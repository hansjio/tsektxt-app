"""Synthetic contract checks. Never downloads checkpoints or opens research data."""
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.testclient import TestClient
import server
from model_registry import model_specs, validate_labels


class Tokenizer:
    def __call__(self, text, **kwargs):
        # One long whitespace word can exceed the token limit.
        return {"input_ids": list(range(129 if len(text) > 100 else 5))}


class Contracts(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(server.app)  # no lifespan: no model downloads
        model = SimpleNamespace(config=SimpleNamespace(id2label={0: "not_credible", 1: "credible"}))
        server.MODELS.update({name: (Tokenizer(), model, spec["repo_id"]) for name, spec in model_specs().items()})

    def tearDown(self):
        server.MODELS.clear()

    def test_mapping_and_pins(self):
        self.assertTrue(self.client.get("/api/health").json()["ok"])
        self.assertTrue(all(len(s["revision"]) == 40 for s in model_specs().values()))
        for labels in ({0: "credible", 1: "not_credible"}, {0: "LABEL_0", 1: "LABEL_1"}):
            with self.assertRaises(ValueError):
                validate_labels(SimpleNamespace(config=SimpleNamespace(id2label=labels)))

    def test_validation_and_busy(self):
        self.assertEqual(self.client.post("/api/analyze", json={"text": " "}).status_code, 400)
        self.assertEqual(self.client.post("/api/analyze", json={"text": "x" * 5001}).status_code, 422)
        server.LOCK.acquire()
        try:
            self.assertEqual(self.client.post("/api/analyze", json={"text": "Practice"}).status_code, 503)
        finally:
            server.LOCK.release()
        server.MODELS.clear()
        self.assertFalse(self.client.get("/api/health").json()["ok"])
        self.assertEqual(self.client.post("/api/analyze", json={"text": "Practice"}).status_code, 503)

    def test_response_calibration_truncation_and_word_offsets(self):
        text = "🧪 " + "a" * 130
        explanation = {"prob_credible": .2, "prob_not_credible": .8, "pred_name": "not_credible", "truncated": False,
                       "words": [{"word": "🧪", "attr": 1.0}], "completeness": {"rel_error": .01, "n_steps": 100}}
        with patch.object(server.interpret, "explain", return_value=explanation), patch.object(server, "load_temperature", return_value=(2., True)):
            response = self.client.post("/api/analyze", json={"text": "  " + text + "  "}).json()
        self.assertEqual(response["text"], text)
        self.assertEqual(len(response["models"]), 3)
        for model in response["models"]:
            self.assertEqual(model["label"], "not_credible")
            self.assertAlmostEqual(model["prob_credible"], 1 / 3)
            self.assertEqual(model["prob_not_credible_raw"], .8)
            self.assertTrue(model["truncated"])
            self.assertEqual(model["words"][0]["end"], 1)  # Python code point, not UTF-16
            self.assertIsNone(model["words"][1]["attr"])

    def test_real_captum_direction_on_tiny_synthetic_network(self):
        import torch

        class TinyModel(torch.nn.Module):
            def __init__(self):
                super().__init__()
                self.embedding = torch.nn.Embedding.from_pretrained(torch.tensor([[0.], [1.], [-.25]]), freeze=False)
                self.config = SimpleNamespace(id2label={0: "not_credible", 1: "credible"})

            def get_input_embeddings(self):
                return self.embedding

            def forward(self, input_ids, attention_mask):
                score = (self.embedding(input_ids).squeeze(-1) * attention_mask).sum(-1)
                return SimpleNamespace(logits=torch.stack([score / 2, -score / 2], dim=-1))

        class TinyTokenizer:
            pad_token_id = 0

            def __call__(self, text, **kwargs):
                return {"input_ids": torch.tensor([[0, 1, 2, 0]]), "attention_mask": torch.ones(1, 4, dtype=torch.long),
                        "offset_mapping": torch.tensor([[[0, 0], [0, 4], [5, 9], [0, 0]]])}

            def get_special_tokens_mask(self, ids, **kwargs):
                return [1, 0, 0, 1]

            def convert_ids_to_tokens(self, ids):
                return [str(i) for i in ids]

        with patch.object(server.interpret, "DEV", "cpu"):
            result = server.interpret.explain(TinyTokenizer(), TinyModel(), "Test Only", n_steps=10, max_steps=10)
        self.assertGreater(result["words"][0]["attr"], 0)
        self.assertLess(result["words"][1]["attr"], 0)
        self.assertLess(result["completeness"]["rel_error"], 1e-5)
        self.assertEqual(result["pred_label"], 0)


if __name__ == "__main__":
    unittest.main()

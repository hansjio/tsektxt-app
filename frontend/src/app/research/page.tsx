import { MarketingHeader } from "@/components/layout/MarketingHeader";
import { ResearchFindingsContent } from "@/components/ResearchFindingsContent";

export default function ResearchPage() {
  return (
    <div>
      <MarketingHeader />
      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <ResearchFindingsContent />
      </main>
    </div>
  );
}

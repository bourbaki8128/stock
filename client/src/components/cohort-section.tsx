import { Writing } from "@shared/schema";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import WritingSection from "./writing-section";

interface CohortSectionProps {
  writings: Writing[];
  cohortNumber: number;
}

export default function CohortSection({ writings, cohortNumber }: CohortSectionProps) {
  const discussionWritings = writings.filter(w => w.type === "discussion");
  const thematicWritings = writings.filter(w => w.type === "thematic");
  const votingWritings = writings.filter(w => w.type === "voting");

  return (
    <Tabs defaultValue="discussion">
      <TabsList>
        <TabsTrigger value="discussion">Discussion</TabsTrigger>
        <TabsTrigger value="thematic">Monthly Thematic</TabsTrigger>
        <TabsTrigger value="voting">Monthly Voting</TabsTrigger>
      </TabsList>

      <TabsContent value="discussion">
        <WritingSection 
          writings={discussionWritings} 
          type="discussion"
          cohortNumber={cohortNumber}
        />
      </TabsContent>

      <TabsContent value="thematic">
        <WritingSection 
          writings={thematicWritings} 
          type="thematic"
          cohortNumber={cohortNumber}
        />
      </TabsContent>

      <TabsContent value="voting">
        <WritingSection 
          writings={votingWritings} 
          type="voting"
          cohortNumber={cohortNumber}
          showVoting
        />
      </TabsContent>
    </Tabs>
  );
}

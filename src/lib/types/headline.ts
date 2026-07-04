export type HeadlineType = "breaking_news" | "announcement" | "ticker";

export interface Headline {
  id: string;
  type: HeadlineType;
  message: string;
  style: {
    speed: number; // px/sec, ticker scroll speed
    color: string; // hex
    backgroundColor: string;
    fontSize: number; // px
    position: "top" | "bottom";
  };
  schedule: {
    startDate: number;
    endDate: number | null;
  };
  isActive: boolean;
  priority: number; // higher shows first when multiple active headlines exist
  createdAt: number;
  updatedAt: number;
}

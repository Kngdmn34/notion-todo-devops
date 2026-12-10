import type { SmartFilter } from "@/types/todo";

export interface SmartListMeta {
  label: string;
  emoji: string;
  description: string;
}

export const SMART_LISTS: Record<SmartFilter, SmartListMeta> = {
  today: {
    label: "Today",
    emoji: "☀️",
    description: "Everything due today, plus overdue tasks that need a new date.",
  },
  inbox: {
    label: "Inbox",
    emoji: "📥",
    description: "Undated tasks waiting to be planned.",
  },
  upcoming: {
    label: "Upcoming",
    emoji: "📅",
    description: "Scheduled for the days ahead.",
  },
  someday: {
    label: "Someday",
    emoji: "🌙",
    description: "Parked for later — no pressure.",
  },
  all: {
    label: "All Tasks",
    emoji: "🗂️",
    description: "Every open task across your projects.",
  },
  urgent: {
    label: "High & Urgent",
    emoji: "🔥",
    description: "Tasks that need your attention first.",
  },
  completed: {
    label: "Completed",
    emoji: "✅",
    description: "Recently finished tasks.",
  },
  archived: {
    label: "Archived",
    emoji: "🗄️",
    description: "Tasks you've put away for good.",
  },
};

export const SMART_LIST_ORDER: SmartFilter[] = [
  "today",
  "inbox",
  "upcoming",
  "someday",
  "all",
  "urgent",
  "completed",
  "archived",
];

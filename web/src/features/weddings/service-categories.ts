import type { IconName } from "../../components/ui/Icon";

export const categories: {
  id: string;
  name: string;
  query: string;
  icon: IconName;
  description: string;
}[] = [
  {
    id: "catering",
    name: "Catering",
    query: "wedding caterers",
    icon: "food",
    description: "Wedding menus, meal counters and catering teams.",
  },
  {
    id: "photography",
    name: "Photography",
    query: "wedding photographers",
    icon: "camera",
    description: "Wedding photography and videography.",
  },
  {
    id: "decoration",
    name: "Decoration",
    query: "wedding decorators",
    icon: "tent",
    description: "Flowers, mandap decoration and stage setups.",
  },
  {
    id: "lighting",
    name: "Lighting",
    query: "wedding lighting services",
    icon: "tent",
    description: "Lighting for the stage, venue and outdoor areas.",
  },
  {
    id: "tent",
    name: "Tent & Mandap",
    query: "wedding tent house mandap",
    icon: "tent",
    description: "Tents, mandaps and seating arrangements.",
  },
  {
    id: "music",
    name: "Music & Rituals",
    query: "wedding band shehnai services",
    icon: "music",
    description: "Wedding bands, shehnai and ceremony services.",
  },
];

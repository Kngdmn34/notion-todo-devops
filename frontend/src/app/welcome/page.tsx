import type { Metadata } from "next";
import WelcomeClient from "./WelcomeClient";

export const metadata: Metadata = {
  title: "Nofira — A calmer place to keep what you have to do",
  description:
    "A local-first, single-person task workspace. Capture in plain words, see what is due today, and focus on one thing at a time.",
};

export default function WelcomePage() {
  return <WelcomeClient />;
}

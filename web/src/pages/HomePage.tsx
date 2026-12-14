import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { SiteHeader } from "../components/layout/SiteHeader";
import { SiteFooter } from "../components/layout/SiteFooter";
import { InfoDialog } from "../components/ui/InfoDialog";
import type { DialogTopic } from "../components/ui/InfoDialog";
import { HomeHero } from "../features/home/HomeHero";
import { HomeFeatures } from "../features/home/HomeFeatures";
import { PlanningShowcase } from "../features/home/PlanningShowcase";
import { InvitationPreview } from "../features/home/InvitationPreview";
import { GuestShowcase } from "../features/home/GuestShowcase";
import { ServicesShowcase } from "../features/home/ServicesShowcase";
import { GettingStarted } from "../features/home/GettingStarted";
import { HomeQuestions } from "../features/home/HomeQuestions";

export function HomePage() {
  const navigate = useNavigate();
  const [dialogTopic, setDialogTopic] = useState<DialogTopic | null>(null);

  return (
    <div className="landing-home" id="top">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SiteHeader onStart={() => navigate("/signup")} />
      <main id="main-content">
        <HomeHero />
        <HomeFeatures />
        <PlanningShowcase />
        <InvitationPreview />
        <GuestShowcase />
        <ServicesShowcase />
        <GettingStarted />
        <HomeQuestions />
      </main>
      <SiteFooter onInfo={setDialogTopic} />
      <InfoDialog topic={dialogTopic} onClose={() => setDialogTopic(null)} />
    </div>
  );
}

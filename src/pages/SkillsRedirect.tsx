import { useEffect } from "react";

// mrcap1.com/skills is the short link used in social captions.
// It forwards to Mr. CAP's free AI agent skills on GitHub.
const SKILLS_URL = "https://github.com/bjoyce1/capism-skills";

export default function SkillsRedirect() {
  useEffect(() => {
    window.location.replace(SKILLS_URL);
  }, []);
  return (
    <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#000", color: "#fff", fontFamily: "system-ui" }}>
      <a href={SKILLS_URL} style={{ color: "#fff" }}>Opening CAPISM Skills on GitHub…</a>
    </div>
  );
}

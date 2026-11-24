export const trustHighlights = [
  {
    id: "formats",
    label: "Private CV vault",
    value: "PDF & DOCX",
    detail: "Isolated private storage — never exposed via public links.",
  },
  {
    id: "verified",
    label: "Curated marketplace",
    value: "Verified roles",
    detail: "Companies are verified and job listings pass admin moderation.",
  },
  {
    id: "explainable",
    label: "Transparent AI",
    value: "Evidence-linked",
    detail: "Every extracted skill cites the exact excerpt from your CV.",
  },
  {
    id: "privacy",
    label: "Data governance",
    value: "Consent controls",
    detail:
      "External AI processing requires your permission for each analysis.",
  },
] as const;

export const platformCapabilities = [
  {
    id: "parsing",
    tag: "CV Intelligence",
    title: "Structured skill evidence you can review",
    description:
      "Upload a readable PDF or DOCX CV to surface technical and domain skills mapped to a normalized catalog, with direct evidence quotes you can review alongside your profile.",
    points: [
      "Private file storage with owner-scoped downloads",
      "Normalized skill taxonomy for consistent matching",
      "Optional external AI opt-in per analysis run",
    ],
  },
  {
    id: "matching",
    tag: "Explainable Matching",
    title: "See why a role fits — and what is missing",
    description:
      "Instead of opaque black-box rankings, CareerMatch shows shared required skills, optional strengths, and gaps so both students and recruiters can evaluate fit clearly.",
    points: [
      "Required vs. preferred skill coverage breakdown",
      "Public job discovery with keyword & mode filters",
      "Human-controlled application submission",
    ],
  },
  {
    id: "pipeline",
    tag: "Verified Hiring",
    title: "End-to-end recruitment with real-time updates",
    description:
      "Employers publish moderated openings, review ranked applicants with transparent evidence, schedule interviews, and confirm outcomes with auditable status history.",
    points: [
      "Company verification & role moderation workflows",
      "Interview scheduling with candidate confirmation",
      "Real-time status notifications and audit trail",
    ],
  },
] as const;

export const roleWorkspaces = [
  {
    id: "student",
    number: "01",
    title: "For students",
    copy: "Make your experience easier to understand. Build your profile, analyze a CV and explore where your skills could take you.",
    href: "/student",
    action: "Open Student workspace",
    signupHref: "/register?role=STUDENT",
    signupLabel: "Register as a student",
    detail: "Your profile. Your next chapter.",
  },
  {
    id: "employer",
    number: "02",
    title: "For employers",
    copy: "Put the right opportunities in front of emerging talent. Manage roles, review applicants and keep hiring decisions in human hands.",
    href: "/employer",
    action: "Open Employer workspace",
    signupHref: "/register?role=EMPLOYER",
    signupLabel: "Register as an employer",
    detail: "Discover the people behind the profiles.",
  },
  {
    id: "admin",
    number: "03",
    title: "For administrators",
    copy: "Help build a platform people can trust. Verify companies, moderate published roles and maintain the career and skill catalogs.",
    href: "/admin",
    action: "Open Admin workspace",
    signupHref: null,
    signupLabel: null,
    detail: "A thoughtful foundation for everyone.",
  },
] as const;

export const faqItems = [
  {
    question: "How is my CV stored and who can view it?",
    answer:
      "Uploaded PDF and DOCX files are stored in private, access-controlled storage rather than public URLs. Only you can download or delete your CV files, and employers only review materials linked to roles you explicitly apply for.",
  },
  {
    question:
      "Does CareerMatch AI send my CV to external AI models automatically?",
    answer:
      "No. External AI processing is disabled by default and requires your explicit opt-in consent before an analysis runs. If an external provider is configured and you do not consent, analysis will not run. The local demo can use a built-in mock provider.",
  },
  {
    question: "Does AI automatically accept or reject job applications?",
    answer:
      "Never. CareerMatch AI surfaces skill evidence and requirement overlap as a decision aid. Students choose which opportunities to apply to, and human hiring teams make every shortlist, interview, and hiring decision.",
  },
  {
    question: "How does CareerMatch prevent spam or unverified job listings?",
    answer:
      "Employer organizations undergo administrator verification, and submitted job postings pass moderation review before appearing in public job discovery. Moderation decisions are recorded in audit history.",
  },
  {
    question: "Can I delete my CV?",
    answer:
      "Yes. You can delete uploaded CVs from your Student workspace. Wait for any active analysis to finish before deleting its document. Full account erasure is not available through the current interface.",
  },
  {
    question: "What file formats work best for CV analysis?",
    answer:
      "Text-selectable PDF and DOCX files produce the cleanest skill extraction and evidence excerpts. If your resume was exported as a flat image scan, re-export it with selectable text before uploading.",
  },
] as const;

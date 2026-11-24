import type { AdminActivity, AdminReport, AdminUser, ModerationJob } from "../types";

export const mockAdminUsers: AdminUser[] = [
  { id: "user-301", name: "Linh Nguyen", email: "linh.nguyen@example.com", role: "Student", registeredAt: "2026-11-17", status: "Active", location: "Ho Chi Minh City" },
  { id: "user-302", name: "Northstar Labs", email: "careers@northstarlabs.example", role: "Employer", registeredAt: "2026-11-16", status: "Pending", location: "Ho Chi Minh City" },
  { id: "user-303", name: "Minh Tran", email: "minh.tran@example.com", role: "Student", registeredAt: "2026-11-14", status: "Active", location: "Thu Duc City" },
  { id: "user-304", name: "Lan Vo", email: "lan.vo@example.com", role: "Employer", registeredAt: "2026-11-12", status: "Active", location: "Da Nang" },
  { id: "user-305", name: "Quoc Pham", email: "quoc.pham@example.com", role: "Student", registeredAt: "2026-11-10", status: "Suspended", location: "Hanoi" },
  { id: "user-306", name: "Mai Le", email: "mai.le@example.com", role: "Admin", registeredAt: "2026-10-20", status: "Active", location: "Ho Chi Minh City" },
  { id: "user-307", name: "An Pham", email: "an.pham@example.com", role: "Student", registeredAt: "2026-11-08", status: "Pending", location: "Da Nang" },
  { id: "user-308", name: "Riverstone Tech", email: "hello@riverstone.example", role: "Employer", registeredAt: "2026-11-05", status: "Active", location: "Hanoi" },
];


export const mockModerationJobs: ModerationJob[] = [
  { id: "moderation-501", title: "Frontend Engineer", company: "Northstar Labs", employer: "Bao Nguyen", submittedAt: "2026-11-17", deadline: "2027-03-30", status: "Pending", location: "Ho Chi Minh City - Hybrid", employmentType: "Full-time", salary: "$1,800-$2,600 / month", description: "Build accessible, responsive experiences for early-career talent and the teams that hire them.", requirements: "React, TypeScript, CSS, accessibility fundamentals, and 2+ years of product experience.", moderationReason: "" },
  { id: "moderation-502", title: "Backend Developer Intern", company: "Northstar Labs", employer: "Bao Nguyen", submittedAt: "2026-11-16", deadline: "2027-02-15", status: "Pending", location: "Ho Chi Minh City - On-site", employmentType: "Internship", salary: "$500-$700 / month", description: "Work with the platform team to build reliable services for our hiring workflows.", requirements: "Node.js fundamentals, SQL, HTTP APIs, and Git.", moderationReason: "" },
  { id: "moderation-503", title: "Remote Data Entry - Earn Fast", company: "QuickCash Hiring", employer: "Account under review", submittedAt: "2026-11-15", deadline: "2026-12-01", status: "Flagged", location: "Remote", employmentType: "Contract", salary: "Unusually high commission", description: "Earn guaranteed income with no experience. Send a processing fee to start onboarding today.", requirements: "No experience required. Upfront equipment payment required.", moderationReason: "Requests an upfront fee and makes unsupported earnings claims." },
  { id: "moderation-504", title: "Product Designer", company: "Brightside Digital", employer: "Lan Vo", submittedAt: "2026-11-13", deadline: "2027-04-18", status: "Approved", location: "Remote - Vietnam", employmentType: "Full-time", salary: "$1,500-$2,200 / month", description: "Shape clear, human-centered workflows from early sketches through polished product UI.", requirements: "Product design experience, prototyping, and design system collaboration.", moderationReason: "" },
  { id: "moderation-505", title: "Unpaid Full-Time Sales Representative", company: "Fast Growth Network", employer: "Account under review", submittedAt: "2026-11-11", deadline: "2026-12-15", status: "Rejected", location: "Ho Chi Minh City", employmentType: "Full-time", salary: "Unpaid / commission only", description: "Full time office role. Applicants must pay a registration and training fee before their first shift.", requirements: "Applicants pay a training and registration fee.", moderationReason: "Requires applicants to pay a fee to access employment." },
  { id: "moderation-506", title: "People Operations Associate", company: "Mosaic Works", employer: "Huy Do", submittedAt: "2026-11-10", deadline: "2027-01-20", status: "Pending", location: "Ho Chi Minh City - Hybrid", employmentType: "Contract", salary: "$900-$1,200 / month", description: "Help create a welcoming and organized experience for candidates and teammates.", requirements: "Strong communication, organization, and a service mindset.", moderationReason: "" },
];

export const mockAdminReports: AdminReport[] = [
  { id: "report-601", reporter: "Minh Tran", reporterEmail: "minh.tran@example.com", targetType: "Job", targetLabel: "Remote Data Entry - Earn Fast", reason: "Requests payment", details: "The listing asks applicants to transfer an equipment processing fee before an interview. I could not verify the employer website.", submittedAt: "2026-11-17", status: "Open", history: [{ status: "Open", date: "2026-11-17", note: "Report submitted" }] },
  { id: "report-602", reporter: "Linh Nguyen", reporterEmail: "linh.nguyen@example.com", targetType: "Job", targetLabel: "Unpaid Full-Time Sales Representative", reason: "Misleading compensation", details: "The post is marked full-time but describes unpaid work and a required training fee.", submittedAt: "2026-11-15", status: "Reviewing", history: [{ status: "Reviewing", date: "2026-11-16", note: "Moderator is reviewing the listing" }, { status: "Open", date: "2026-11-15", note: "Report submitted" }] },
  { id: "report-603", reporter: "Vy Do", reporterEmail: "vy.do@example.com", targetType: "Account", targetLabel: "QuickCash Hiring", reason: "Impersonation concern", details: "The company name and logo appear to belong to a different local business.", submittedAt: "2026-11-14", status: "Open", history: [{ status: "Open", date: "2026-11-14", note: "Report submitted" }] },
  { id: "report-604", reporter: "An Pham", reporterEmail: "an.pham@example.com", targetType: "Job", targetLabel: "Product Designer", reason: "Incorrect job location", details: "The listed location does not match the company profile. The employer corrected it after contact.", submittedAt: "2026-11-10", status: "Resolved", history: [{ status: "Resolved", date: "2026-11-12", note: "Location corrected by employer" }, { status: "Reviewing", date: "2026-11-11", note: "Moderator contacted employer" }, { status: "Open", date: "2026-11-10", note: "Report submitted" }] },
];

export const mockAdminActivities: AdminActivity[] = [
  { id: "activity-701", title: "Job flagged for review", detail: "Remote Data Entry - Earn Fast", date: "2026-11-17", tone: "rose" },
  { id: "activity-702", title: "New employer verification", detail: "Northstar Labs", date: "2026-11-16", tone: "amber" },
  { id: "activity-703", title: "New student registration", detail: "Linh Nguyen", date: "2026-11-17", tone: "sky" },
  { id: "activity-704", title: "Report resolved", detail: "Incorrect job location", date: "2026-11-12", tone: "emerald" },
  { id: "activity-705", title: "Job approved", detail: "Product Designer at Brightside Digital", date: "2026-11-13", tone: "emerald" },
];

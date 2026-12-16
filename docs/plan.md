# DegreeOS Phase 1 Product Plan

## What it is
DegreeOS is a university ROI intelligence platform combining student discovery, program comparison, and explainable education-finance planning.
Phase 1 is a polished, working MVP using clearly labeled illustrative data while establishing the foundation for verified university intelligence and consultant SaaS workflows.

## Who it's for
- Prospective Indian students planning US postgraduate STEM study
- Parents and financial sponsors evaluating affordability, repayment, and risk
- Study-abroad consultants and agencies managing multiple students and monetizing advisory workflows

## Core features and experience
- Responsive university and STEM-program discovery with filters, comparison, costs, duration, outcomes, and data-confidence context
- Deterministic, explainable financial intelligence for total education cost, ROI, EMI, NPV, payback period, affordability, and downside scenarios
- Student profiles and saved comparisons for direct users, plus consultant-managed student accounts in isolated workspaces
- Consultant dashboard for managing clients, running personalized analyses, and producing branded financial reports
- Professional authentication, role-based access, and tenant separation for students, sponsors, consultants, and administrators
- Demo-data labeling throughout the experience; records carry source, academic year, currency, and verification status
- Admin-only CSV/Excel import for maintaining verified university and program data; public users cannot upload datasets
- Modular data boundaries prepared for future IPEDS, College Scorecard, BLS, university API, scholarship, lending, expense, refinancing, and risk-analysis integrations
- Any unavailable live integration is explicitly identified rather than represented as operational

## Phase 1: what gets built now
- A complete combined dashboard and analyst workspace centered on university/program discovery, comparison, and financial analysis
- A seeded catalog of 50 sample universities and 200 STEM programs with realistic illustrative tuition, living costs, duration, and career outcomes, visibly marked as demo data
- Financial calculation flows that expose assumptions, formulas, outputs, and scenario changes so results are testable and understandable
- Account and workspace flows supporting direct student access and consultant-managed student records, with secure role and tenant boundaries
- Consultant client management, saved analyses, and branded report generation using the same calculation engine
- Administrator controls for CSV/Excel import and verification metadata, with validation feedback and safe update behavior
- A scalable architecture that keeps future external data providers and additional financial products as later modules rather than pretending they are live in Phase 1
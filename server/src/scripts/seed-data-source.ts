import type { CreateJobInput } from "../shared/index.js";

export interface SeedResumeSpec {
  slug: string;
  format: "pdf" | "docx";
  jobIndex: 0 | 1;
  name: string;
  headline: string;
  contactLine: string;
  sections: Array<{
    heading: string;
    lines: string[];
  }>;
}

export const SEED_JOBS: CreateJobInput[] = [
  {
    title: "Senior Full-Stack & Applied AI Engineer",
    department: "Product Engineering",
    location: "Remote (North America / EU)",
    employmentType: "Full-time",
    description: `We build workflow software for B2B knowledge teams where reliability, latency, and verifiable outputs matter. You will own end-to-end product features spanning React + TypeScript interfaces, Node.js/TypeScript APIs, MongoDB data models, and production Retrieval-Augmented Generation (RAG) pipelines.

Responsibilities:
- Architect responsive, high-density React + TypeScript applications with strict type contracts across client and server.
- Build Node.js / Express services with JWT security, tenant isolation, background queues, and structured observability.
- Design and tune document ingestion, semantic chunking, vector embeddings, and MongoDB Atlas Vector Search pipelines that cite verifiable source passages.
- Enforce deterministic evaluation guardrails, automated test suites, and prompt-injection defenses around LLM workflows.
- Deploy containerized services on AWS with Docker and GitHub Actions CI/CD.`,
    rubric: [
      {
        id: "fs_ts_react",
        label: "TypeScript & React Architecture",
        description:
          "4+ years shipping complex production SPAs with strict TypeScript, modern React hooks, and TanStack Query.",
        kind: "must_have",
        weight: 9,
      },
      {
        id: "fs_node_api",
        label: "Node.js, Express & Multi-Tenant APIs",
        description:
          "Production ownership of Node.js REST APIs, JWT auth, organization isolation, and async job queues.",
        kind: "must_have",
        weight: 9,
      },
      {
        id: "fs_rag_mongo",
        label: "RAG Pipelines & MongoDB Vector Search",
        description:
          "Hands-on experience with PDF/document chunking, embeddings, MongoDB Atlas Vector Search, and structured JSON LLM outputs.",
        kind: "must_have",
        weight: 8,
      },
      {
        id: "fs_testing",
        label: "Automated Testing & LLM Guardrails",
        description:
          "Integration testing with Vitest/Supertest, citation verification, and prompt-injection defenses.",
        kind: "nice_to_have",
        weight: 6,
      },
      {
        id: "fs_cloud",
        label: "AWS, Docker & CI/CD Operations",
        description:
          "Containerized deployments on AWS ECS/EKS, GitHub Actions pipelines, and p95 latency monitoring.",
        kind: "nice_to_have",
        weight: 5,
      },
    ],
  },
  {
    title: "Lead Product Data Analyst",
    department: "Data & Decision Science",
    location: "Hybrid — New York",
    employmentType: "Full-time",
    description: `We are hiring a Lead Product Data Analyst to partner directly with Product and Revenue leadership. You will own governed warehouse models, design rigorous A/B experiments, and surface clear operational metrics that guide roadmap investments.

Responsibilities:
- Build clean, tested analytical models in Snowflake or BigQuery using modern SQL and dbt.
- Design, size, and analyze product experiments (A/B tests, retention cohorts, conversion funnels) with statistical rigor.
- Partner with executives to build trusted Looker / Tableau operating dashboards and weekly business reviews.
- Write Python scripts for anomaly detection, cohort diagnostics, and statistical modeling.`,
    rubric: [
      {
        id: "da_sql_dbt",
        label: "Advanced SQL & dbt Warehouse Modeling",
        description:
          "Dimensional data modeling, complex window functions, and tested dbt pipelines on Snowflake or BigQuery.",
        kind: "must_have",
        weight: 9,
      },
      {
        id: "da_exp_kpi",
        label: "A/B Experimentation & Cohort Metrics",
        description:
          "Designing product A/B tests, power calculations, retention cohort analyses, and funnel diagnostics.",
        kind: "must_have",
        weight: 9,
      },
      {
        id: "da_bi",
        label: "Looker / Tableau Executive Dashboards",
        description:
          "Building governed BI semantic layers and actionable executive dashboards in Looker or Tableau.",
        kind: "must_have",
        weight: 7,
      },
      {
        id: "da_python",
        label: "Python Statistical Analysis",
        description:
          "Using Python (pandas, scipy, statsmodels) for deeper causal inference, forecasting, and automation.",
        kind: "nice_to_have",
        weight: 6,
      },
    ],
  },
];

export const SEED_RESUMES: SeedResumeSpec[] = [
  {
    slug: "elena-rostova-staff-fullstack",
    format: "pdf",
    jobIndex: 0,
    name: "Elena Rostova",
    headline: "Senior Full-Stack & Applied AI Engineer",
    contactLine: "elena.rostova@protonmail.com | San Francisco, CA | 7 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Full-stack product engineer with 7 years of experience building strict TypeScript, React, and Node.js B2B platforms.",
          "Led production RAG search and citation pipelines over 1.8M legal and financial PDFs using MongoDB Atlas Vector Search and Gemini structured outputs.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Staff Full-Stack Engineer — ClauseGrid AI (2023 - 2026)",
          "- Architected a multi-tenant React 19 and strict TypeScript workspace with TanStack Query, cutting review time by 44% across 190 enterprise orgs.",
          "- Built the Node.js and Express ingestion API with httpOnly JWT auth, strict orgId tenant scoping, and a bounded async queue processing 14,000 PDFs/day.",
          "- Implemented section-aware PDF chunking, 768-dim vector embeddings, and MongoDB Atlas Vector Search ($vectorSearch) with verbatim quote verification.",
          "- Added Vitest + Supertest integration suites and XML delimiter prompt-injection defenses, reducing hallucinated citations from 9.2% to 0.4%.",
          "Senior Software Engineer — FinStack Systems (2020 - 2023)",
          "- Owned containerized Node.js and TypeScript microservices deployed via Docker and GitHub Actions CI/CD onto AWS ECS, maintaining 99.97% uptime.",
          "- Redesigned React data tables with virtualized rendering and keyboard navigation, reducing p95 interaction latency from 310ms to 38ms.",
        ],
      },
      {
        heading: "Skills",
        lines: [
          "TypeScript, React, Vite, TanStack Query, Tailwind CSS, Node.js, Express, MongoDB Atlas Vector Search, Mongoose, Gemini API, OpenAI, RAG, Embeddings, Vitest, Supertest, Docker, AWS ECS, GitHub Actions",
        ],
      },
      {
        heading: "Education",
        lines: ["B.S. in Computer Science — University of Washington (2019)"],
      },
    ],
  },
  {
    slug: "marcus-vance-backend-ai",
    format: "docx",
    jobIndex: 0,
    name: "Marcus Vance",
    headline: "Senior Backend & AI Systems Engineer",
    contactLine: "marcus.vance@hey.com | Austin, TX | 6 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Backend-focused software engineer with 6 years of experience scaling Node.js APIs, MongoDB clusters, and LLM retrieval workflows.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Senior Software Engineer — DocuPulse (2022 - 2026)",
          "- Built Node.js and Express REST APIs serving 600 req/s with JWT refresh rotation, rate limiting, and multi-organization RBAC.",
          "- Built a RAG contract analyzer storing OpenAI embeddings in MongoDB Atlas Vector Search, returning structured JSON scores per clause.",
          "- Built React + TypeScript internal admin dashboards for support workflows and queue inspection.",
          "- Provisioned AWS ECS services with Docker, Terraform, and automated Vitest API regression suites in GitHub Actions.",
          "Software Engineer — RelayCloud (2020 - 2022)",
          "- Developed Node.js webhook workers and Mongoose aggregation pipelines across 40M audit events.",
        ],
      },
      {
        heading: "Skills",
        lines: [
          "Node.js, TypeScript, Express, MongoDB Atlas, Mongoose, Vector Search, Embeddings, OpenAI, React, Docker, AWS, Terraform, Vitest",
        ],
      },
      {
        heading: "Education",
        lines: ["B.S. in Software Engineering — UT Austin (2020)"],
      },
    ],
  },
  {
    slug: "priya-nair-frontend-architect",
    format: "pdf",
    jobIndex: 0,
    name: "Priya Nair",
    headline: "Principal Frontend Engineer (React & TypeScript)",
    contactLine: "priya.nair@fastmail.com | Seattle, WA | 6 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Frontend specialist with 6 years of experience crafting design systems, accessible React + TypeScript SPAs, and Node.js BFF APIs.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Senior Frontend Engineer — LatticeFlow (2022 - 2026)",
          "- Led React 18 and strict TypeScript architecture for an analytics studio used by 35,000 weekly active hiring managers.",
          "- Built a Node.js and Express Backend-for-Frontend layer with cookie-based JWT sessions, Zod schema validation, and organization permissions.",
          "- Established Playwright and Vitest testing standards across 140 UI primitives and API endpoints.",
          "Frontend Engineer — ClearMetric (2020 - 2022)",
          "- Built interactive side-by-side comparison tables, keyboard shortcuts, and client PDF export pipelines in React and TypeScript.",
        ],
      },
      {
        heading: "Skills",
        lines: [
          "TypeScript, React, Vite, Tailwind CSS, Radix UI, TanStack Query, Node.js, Express, PostgreSQL, Vitest, Playwright, GitHub Actions",
        ],
      },
      {
        heading: "Education",
        lines: ["B.Tech in Information Technology — NIT Surathkal (2020)"],
      },
    ],
  },
  {
    slug: "david-kim-fullstack-generalist",
    format: "docx",
    jobIndex: 0,
    name: "David Kim",
    headline: "Full-Stack Developer",
    contactLine: "dkim.dev@gmail.com | Chicago, IL | 3 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Full-stack developer with 3 years of experience building customer portals in React, TypeScript, Node.js, and MongoDB.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Full-Stack Developer — BrightCart Commerce (2023 - 2026)",
          "- Developed merchant onboarding flows in React and TypeScript and maintained Express + Mongoose CRUD endpoints.",
          "- Prototyped an internal FAQ chatbot hackathon project calling the OpenAI chat endpoint with basic keyword search in MongoDB.",
          "- Containerized staging environments using Docker and deployed previews on AWS EC2.",
        ],
      },
      {
        heading: "Projects",
        lines: [
          "ResumeBuddy Prototype — Built a weekend PDF uploader with Node.js and OpenAI JSON mode to summarize student resumes.",
        ],
      },
      {
        heading: "Skills",
        lines: [
          "JavaScript, TypeScript, React, Node.js, Express, MongoDB, Mongoose, OpenAI API, Docker, AWS EC2",
        ],
      },
      {
        heading: "Education",
        lines: ["B.S. in Computer Science — UIUC (2023)"],
      },
    ],
  },
  {
    slug: "tomasz-kowalski-ios-mobile",
    format: "pdf",
    jobIndex: 0,
    name: "Tomasz Kowalski",
    headline: "Senior iOS Engineer (Swift / SwiftUI)",
    contactLine: "tomasz.k@icloud.com | Warsaw, Poland | 5 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Native iOS engineer with 5 years of experience shipping consumer fitness and audio apps in Swift, SwiftUI, and CoreData.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Senior iOS Developer — PulseRun Health (2021 - 2026)",
          "- Built custom Metal shaders, WorkoutKit integrations, and offline CoreData sync for 420k iPhone and Apple Watch subscribers.",
          "- Automated App Store releases using Fastlane and GitHub Actions CI pipelines.",
        ],
      },
      {
        heading: "Skills",
        lines: ["Swift, SwiftUI, UIKit, Combine, CoreData, Metal, Xcode, Fastlane, Git"],
      },
      {
        heading: "Education",
        lines: ["M.Sc. in Computer Science — Warsaw University of Technology (2021)"],
      },
    ],
  },
  {
    slug: "hannah-alvarez-lead-product-analyst",
    format: "pdf",
    jobIndex: 1,
    name: "Hannah Alvarez",
    headline: "Lead Product Data Analyst",
    contactLine: "hannah.alvarez@gmail.com | New York, NY | 7 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Product analytics lead with 7 years of experience owning Snowflake + dbt warehouse layers, A/B experimentation, and Looker executive reporting for B2B SaaS.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Lead Product Data Analyst — Rampart Cloud (2022 - 2026)",
          "- Architected 85 governed dbt models in Snowflake using incremental SQL window functions, cutting morning dashboard SLA times by 62%.",
          "- Owned end-to-end A/B experimentation framework across onboarding and pricing, running power calculations and cohort retention readouts for 40+ launches.",
          "- Built the company-wide Looker semantic layer and weekly Net Dollar Retention executive operating dashboard used by CEO and VP Product.",
          "- Wrote Python (pandas, statsmodels, scipy) scripts for CUPED variance reduction and automated funnel anomaly alerts.",
          "Senior Data Analyst — VeloCRM (2019 - 2022)",
          "- Analyzed B2B seat expansion and self-serve conversion funnels in BigQuery SQL and Tableau, uncovering a $2.4M annual expansion lever.",
        ],
      },
      {
        heading: "Skills",
        lines: [
          "SQL, dbt, Snowflake, BigQuery, Looker, LookML, Tableau, A/B Testing, Cohort Analysis, Python, pandas, statsmodels, SciPy, B2B SaaS Metrics",
        ],
      },
      {
        heading: "Education",
        lines: ["M.S. in Applied Statistics — NYU (2019)"],
      },
    ],
  },
  {
    slug: "samuel-osei-bi-engineer",
    format: "docx",
    jobIndex: 1,
    name: "Samuel Osei",
    headline: "Senior BI & Analytics Engineer",
    contactLine: "samuel.osei@outlook.com | Brooklyn, NY | 5 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Analytics engineer with 5 years of experience building dbt data marts in Snowflake and executive Tableau + Looker suites.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Senior Analytics Engineer — HarborPay (2022 - 2026)",
          "- Designed dimensional Snowflake schemas and 60+ tested dbt SQL models tracking merchant GMV and cohort churn.",
          "- Built executive Tableau and Looker dashboards monitoring daily payment conversion and support SLAs.",
          "- Partnered with finance on quarterly revenue retention cohorts.",
        ],
      },
      {
        heading: "Skills",
        lines: [
          "SQL, dbt, Snowflake, PostgreSQL, Tableau, Looker, Dimensional Modeling, Git",
        ],
      },
      {
        heading: "Education",
        lines: ["B.A. in Economics — Rutgers University (2020)"],
      },
    ],
  },
  {
    slug: "chloe-bennett-marketing-ops",
    format: "pdf",
    jobIndex: 1,
    name: "Chloe Bennett",
    headline: "Marketing Operations & Reporting Specialist",
    contactLine: "chloe.bennett@me.com | Boston, MA | 3 years of experience",
    sections: [
      {
        heading: "Summary",
        lines: [
          "Marketing operations specialist managing HubSpot campaigns, UTM attribution spreadsheets, and Tableau campaign views.",
        ],
      },
      {
        heading: "Experience",
        lines: [
          "Marketing Operations Analyst — BrightLeaf Media (2023 - 2026)",
          "- Maintained weekly paid-search spend trackers in Excel and refreshed pre-built Tableau campaign dashboards.",
          "- Ran basic subject-line split tests on HubSpot email newsletters.",
        ],
      },
      {
        heading: "Skills",
        lines: ["HubSpot, Salesforce, Excel, Google Analytics, Tableau Viewer"],
      },
      {
        heading: "Education",
        lines: ["B.S. in Marketing — Northeastern University (2023)"],
      },
    ],
  },
];


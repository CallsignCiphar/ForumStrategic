import type {PageTemplate} from './index';
/** Fixed public templates. These values preserve the current verified publication copy. */
export const ADDITIONAL_PAGE_TEMPLATES:PageTemplate[]=[
  {
    "key": "topics",
    "name": "Topics",
    "path": "/topics",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Topics",
        "description": "Browse Pakistan Strategic Forum by topic: defence, geopolitics, national affairs, history and more, with the latest analysis and most read pieces for each.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "",
        "title": "Topics",
        "accent": "",
        "lede": "Browse Pakistan Strategic Forum by topic: defence, geopolitics, national affairs, history and more, with the latest analysis and most read pieces for each."
      }
    }
  },
  {
    "key": "reports",
    "name": "Reports",
    "path": "/reports",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Reports",
        "description": "Read in-depth PSF reports and policy briefs on defence, regional security and the issues shaping Pakistan, each with a downloadable PDF.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "",
        "title": "Reports",
        "accent": "",
        "lede": "Read in-depth PSF reports and policy briefs on defence, regional security and the issues shaping Pakistan, each with a downloadable PDF."
      }
    }
  },
  {
    "key": "newsroom",
    "name": "Newsroom",
    "path": "/newsroom",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "regions",
        "label": "Regional summary",
        "fields": [
          {
            "key": "regionsTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "regionsEmpty",
            "label": "Empty message",
            "kind": "text",
            "max": 500,
            "min": 1
          },
          {
            "key": "coverageLink",
            "label": "Coverage link",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Newsroom",
        "description": "Short, verified updates on events that matter to Pakistan's security environment, published by the PSF desk as developments unfold.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "PSF Newsroom",
        "title": "Newsroom",
        "accent": "",
        "lede": "Short, verified updates on events that matter to Pakistan's security environment, published by the PSF desk as developments unfold.",
        "regionsTitle": "Most active regions this week",
        "regionsEmpty": "No regional updates in the past seven days.",
        "coverageLink": {
          "label": "Explore Global Watch",
          "href": "/global-watch"
        }
      }
    }
  },
  {
    "key": "global-watch",
    "name": "Global Watch",
    "path": "/global-watch",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "headings",
        "label": "Coverage sections",
        "fields": [
          {
            "key": "regionsTitle",
            "label": "Regional heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "countriesTitle",
            "label": "Country heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "recentTitle",
            "label": "Recent heading",
            "kind": "text",
            "max": 200,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Global Watch",
        "description": "Explore an interactive globe of PSF coverage. Tap a country to see its status brief with our latest articles, reports and newsroom updates.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "PSF Coverage",
        "title": "Global Watch",
        "accent": "",
        "lede": "Explore an interactive globe of PSF coverage. Tap a country to see its status brief with our latest articles, reports and newsroom updates.",
        "regionsTitle": "Coverage by region",
        "countriesTitle": "Most covered countries",
        "recentTitle": "Recent coverage"
      }
    }
  },
  {
    "key": "peer-review",
    "name": "How peer review works",
    "path": "/research/peer-review",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "body",
        "label": "Guidance",
        "fields": [
          {
            "key": "sections",
            "label": "Content sections",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 180,
                "min": 1
              },
              {
                "key": "body",
                "label": "Content",
                "kind": "richtext",
                "min": 1,
                "max": 30000,
                "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
              }
            ],
            "max": 30,
            "min": 1
          }
        ]
      },
      {
        "key": "actions",
        "label": "Actions",
        "fields": [
          {
            "key": "primary",
            "label": "Primary action",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary action",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "How peer review works",
        "description": "How a research submission moves from editorial screening to publication.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "Our process",
        "title": "Independent review. Considered decisions.",
        "accent": "",
        "lede": "How a research submission moves from editorial screening to publication.",
        "sections": [
          {
            "title": "Editorial screening",
            "body": "An editor checks the submission’s fit with PSF’s scope, originality, completeness and research standards. A submission may be returned for clarification or declined before external review."
          },
          {
            "title": "Academic and PSF assessment",
            "body": "New submissions are assessed by one academic reviewer and one PSF reviewer. Assigned reviewers can see author names and institutions, but cannot read private cover notes, ethics letters or identity documents. Authors receive feedback under reviewer-slot labels and never receive reviewer identities.\n\nEarlier manuscripts retain their recorded confidentiality rules, including double-blind assessment where applicable. Reviewers must disclose conflicts and treat every manuscript as confidential."
          },
          {
            "title": "Decisions and revisions",
            "body": "Reviewers may recommend acceptance, minor revisions, major revisions or rejection. The handling editor considers their reports and records a decision. A request for revisions should be answered with a revised manuscript and a point-by-point response."
          },
          {
            "title": "Final approval",
            "body": "A different editor provides final approval. Approval by a reviewer alone does not publish a paper. The publication record shows the original publication date and any later updates."
          },
          {
            "title": "Research integrity",
            "body": "Authors remain responsible for accuracy, citations, permissions, conflicts of interest and any disclosed use of AI tools. Reviewers must not upload confidential manuscripts to third-party AI tools.\n\nRead the [Editorial Policy](/editorial-policy) and [Contributor Agreement](/contributor-agreement) before submitting."
          }
        ],
        "primary": {
          "label": "Prepare your submission",
          "href": "/research/submit"
        },
        "secondary": {
          "label": "Contact PSF",
          "href": "/contact"
        }
      }
    }
  },
  {
    "key": "submit-paper",
    "name": "Submit a paper",
    "path": "/research/submit",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "body",
        "label": "Guidance",
        "fields": [
          {
            "key": "sections",
            "label": "Content sections",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 180,
                "min": 1
              },
              {
                "key": "body",
                "label": "Content",
                "kind": "richtext",
                "min": 1,
                "max": 30000,
                "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
              }
            ],
            "max": 30,
            "min": 1
          }
        ]
      },
      {
        "key": "actions",
        "label": "Actions",
        "fields": [
          {
            "key": "primary",
            "label": "Primary action",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary action",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Submit a paper",
        "description": "Prepare original, well-sourced work on defence, security, regional affairs or strategic history.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "For researchers",
        "title": "Bring your research to PSF.",
        "accent": "",
        "lede": "Prepare original, well-sourced work on defence, security, regional affairs or strategic history.",
        "sections": [
          {
            "title": "Prepare your manuscript",
            "body": "- State the research question, method, findings and contribution clearly.\n- Include an abstract, keywords and complete references.\n- Remove names, affiliations, acknowledgements and identifying metadata from the review manuscript. Supply author information separately.\n- Explain limitations and distinguish evidence from interpretation.\n- Provide captions, alt text, credits and permission for every image or figure."
          },
          {
            "title": "Confirm your declarations",
            "body": "Confirm that the work is original, that you hold the necessary rights, and that all co-authors agree to submission. Disclose funding, conflicts of interest and material use of AI tools."
          },
          {
            "title": "Apply, then submit",
            "body": "Create a contributor account, verify your email and apply for research access. Approved researchers can prepare drafts and submit them for editorial assessment. You can follow progress and respond to revision requests through your account."
          },
          {
            "title": "Review and publication",
            "body": "New research submissions undergo editorial screening, academic and PSF peer review and separate final editorial approval. Assigned reviewers can see author names and institutions; authors receive no reviewer identities. Earlier manuscripts retain their recorded confidentiality rules. Acceptance is not guaranteed. Read [how peer review works](/research/peer-review) for the full process.\n\nYou retain copyright and grant PSF the publication rights described in the [Contributor Agreement](/contributor-agreement)."
          }
        ],
        "primary": {
          "label": "Apply as a researcher",
          "href": "/join?track=research"
        },
        "secondary": {
          "label": "Sign in to submit",
          "href": "/sign-in?next=%2Fportal%2Fresearch%2Fnew"
        }
      }
    }
  },
  {
    "key": "publish-with-us",
    "name": "Publish with us",
    "path": "/write-for-psf",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "body",
        "label": "Contributor guidance",
        "fields": [
          {
            "key": "sections",
            "label": "Content sections",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 180,
                "min": 1
              },
              {
                "key": "body",
                "label": "Content",
                "kind": "richtext",
                "min": 1,
                "max": 30000,
                "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
              }
            ],
            "max": 30,
            "min": 1
          }
        ]
      },
      {
        "key": "actions",
        "label": "Actions",
        "fields": [
          {
            "key": "primary",
            "label": "Primary action",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary action",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Publish with us",
        "description": "How to write for Pakistan Strategic Forum: what we publish, recommended formats and lengths, how pieces are reviewed, and how to submit your work.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "Pakistan Strategic Forum",
        "title": "Publish with us",
        "accent": "",
        "lede": "How to write for Pakistan Strategic Forum: what we publish, recommended formats and lengths, how pieces are reviewed, and how to submit your work.",
        "sections": [
          {
            "title": "Bring evidence. Add perspective.",
            "body": "PSF welcomes original reporting, analysis and explainers on defence, regional affairs, public policy and strategic history. Research papers and policy briefs follow the Research review process."
          },
          {
            "title": "Prepare your manuscript",
            "body": "- Use a clear headline, a concise abstract and relevant keywords.\n- Support factual claims with credible sources and distinguish evidence from assessment.\n- Credit images and quotations, and confirm permission to use them.\n- Disclose relevant affiliations, conflicts of interest and substantial use of AI tools."
          },
          {
            "title": "Application and submission",
            "body": "Choose your contributor track, verify your email and complete your application. Approved contributors can save a draft, confirm the author declaration and submit it for editorial consideration. Publication is subject to review and acceptance."
          }
        ],
        "primary": {
          "label": "Apply to contribute",
          "href": "/join"
        },
        "secondary": {
          "label": "Contributor Agreement",
          "href": "/contributor-agreement"
        }
      }
    }
  },
  {
    "key": "collaborations",
    "name": "Collaborations",
    "path": "/collaborations",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "body",
        "label": "Content",
        "fields": [
          {
            "key": "sections",
            "label": "Content sections",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 180,
                "min": 1
              },
              {
                "key": "body",
                "label": "Content",
                "kind": "richtext",
                "min": 1,
                "max": 30000,
                "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
              }
            ],
            "max": 30,
            "min": 1
          }
        ]
      },
      {
        "key": "actions",
        "label": "Actions",
        "fields": [
          {
            "key": "primary",
            "label": "Primary action",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary action",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Collaborations",
        "description": "Events, conferences and institutional collaborations Pakistan Strategic Forum has hosted or joined with partner organisations, current and past.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "Pakistan Strategic Forum",
        "title": "Collaborations",
        "accent": "",
        "lede": "Events, conferences and institutional collaborations Pakistan Strategic Forum has hosted or joined with partner organisations, current and past.",
        "sections": [
          {
            "title": "Research, dialogue and public understanding",
            "body": "Our editorial focus connects defence, regional security, public policy and strategic history. Published work is assessed on its evidence, relevance and contribution to informed discussion.\n\nIndividual researchers and institutional authors can use the contributor process. Any affiliation or support relevant to the work must be disclosed; editorial review applies to all submissions."
          }
        ],
        "primary": {
          "label": "Contribute research or analysis",
          "href": "/write-for-psf"
        },
        "secondary": {
          "label": "Editorial standards",
          "href": "/editorial-policy"
        }
      }
    }
  },
  {
    "key": "contact",
    "name": "Contact",
    "path": "/contact",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "routing",
        "label": "Enquiry routes",
        "fields": [
          {
            "key": "routingTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "routes",
            "label": "Routes",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Description",
                "kind": "text",
                "max": 600,
                "min": 1
              },
              {
                "key": "action",
                "label": "Action",
                "kind": "link"
              }
            ],
            "max": 12,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Contact",
        "description": "Contact Pakistan Strategic Forum for editorial enquiries, to report an error in our coverage, or to ask about advertising and partnerships.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "",
        "title": "Contact PSF",
        "accent": "",
        "lede": "Contact Pakistan Strategic Forum for editorial enquiries, to report an error in our coverage, or to ask about advertising and partnerships.",
        "routingTitle": "How we can help",
        "routes": [
          {
            "title": "Editorial questions and pitches",
            "body": "Use this form and choose Editorial.",
            "action": {
              "label": "Start an editorial enquiry",
              "href": "/contact?reason=Editorial#message"
            }
          },
          {
            "title": "Report an error",
            "body": "Use the error report form to flag a factual mistake.",
            "action": {
              "label": "Report an error",
              "href": "/corrections#message"
            }
          },
          {
            "title": "Advertising",
            "body": "Visit Advertise With Us for placements and campaign enquiries.",
            "action": {
              "label": "Explore placements",
              "href": "/advertise"
            }
          },
          {
            "title": "Research submissions",
            "body": "Apply as a researcher to submit your work for review.",
            "action": {
              "label": "Research guidance",
              "href": "/write-for-psf"
            }
          },
          {
            "title": "Technical problems",
            "body": "For problems with your account or the website, choose Technical issue.",
            "action": {
              "label": "Report a technical issue",
              "href": "/contact?reason=Technical+issue#message"
            }
          },
          {
            "title": "Partnerships and events",
            "body": "Use this form and choose Partnerships and events.",
            "action": {
              "label": "Send a partnership enquiry",
              "href": "/contact?reason=Partnerships+and+events#message"
            }
          }
        ]
      }
    }
  },
  {
    "key": "advertise",
    "name": "Advertise with PSF",
    "path": "/advertise",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "action",
        "label": "Hero action",
        "fields": [
          {
            "key": "enquire",
            "label": "Action",
            "kind": "link"
          }
        ]
      },
      {
        "key": "audience",
        "label": "Audience",
        "fields": [
          {
            "key": "showAudience",
            "label": "Show audience section",
            "kind": "toggle"
          },
          {
            "key": "audienceTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "audience",
            "label": "Audience cards",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Description",
                "kind": "text",
                "max": 600,
                "min": 1
              }
            ],
            "max": 8,
            "min": 0
          }
        ],
        "optional": true
      },
      {
        "key": "placements",
        "label": "Placements",
        "fields": [
          {
            "key": "placementsTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          }
        ]
      },
      {
        "key": "policies",
        "label": "Policies",
        "fields": [
          {
            "key": "formatsTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "formatsBody",
            "label": "Format requirements",
            "kind": "richtext",
            "min": 1,
            "max": 30000,
            "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
          },
          {
            "key": "independenceTitle",
            "label": "Independence heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "independenceBody",
            "label": "Independence statement",
            "kind": "richtext",
            "min": 1,
            "max": 30000,
            "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
          }
        ]
      },
      {
        "key": "process",
        "label": "Process",
        "fields": [
          {
            "key": "processTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "steps",
            "label": "Steps",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Description",
                "kind": "text",
                "max": 600,
                "min": 1
              }
            ],
            "max": 12,
            "min": 1
          }
        ]
      },
      {
        "key": "faqs",
        "label": "FAQs",
        "fields": [
          {
            "key": "showFaqs",
            "label": "Show faqs",
            "kind": "toggle"
          },
          {
            "key": "faqTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "faqs",
            "label": "Questions",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Question",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Answer",
                "kind": "richtext",
                "min": 1,
                "max": 30000,
                "hint": "Paragraphs, bold, links, lists, notes and tables. No HTML or scripts."
              }
            ],
            "max": 20,
            "min": 0
          }
        ],
        "optional": true
      }
    ],
    "defaults": {
      "seo": {
        "title": "Advertise with PSF",
        "description": "Place your brand alongside focused analysis of defence, geopolitics and public policy.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "Advertise with us",
        "title": "Reach Pakistan’s defence and policy audience",
        "accent": "",
        "lede": "The general public, officials, officers, analysts, students and journalists read Pakistan Strategic Forum. Advertising is clearly labelled and kept apart from editorial decisions.",
        "enquire": {
          "label": "Enquire now",
          "href": "#message"
        },
        "showAudience": true,
        "audienceTitle": "Who reads us",
        "audience": [
          {
            "title": "The people of Pakistan",
            "body": "Citizens who want defence and geopolitics explained in plain language."
          },
          {
            "title": "Decision makers",
            "body": "Analysis for government, armed forces and diplomatic readers."
          },
          {
            "title": "Analysts and academics",
            "body": "Universities, think tanks and research centres studying strategy and public policy."
          },
          {
            "title": "Pakistan and abroad",
            "body": "Context and evidence for readers in Pakistan and people following the region worldwide."
          }
        ],
        "placementsTitle": "Placements",
        "formatsTitle": "Formats and policies",
        "formatsBody": "JPG, PNG, WebP and GIF creatives are accepted in the specified dimensions, including images at twice those dimensions. Files must be no larger than 300 KB, or 400 KB per carousel slide. Animated GIFs must run for no more than 15 seconds and must not flash more than three times per second.\n\nWe do not accept political advertising, gambling promotions or unverified claims.",
        "independenceTitle": "Editorial independence",
        "independenceBody": "Advertising and partnerships never influence our editorial decisions. Advertising is labelled and is kept separate from editorial work.",
        "processTitle": "How it works",
        "steps": [
          {
            "title": "Enquire",
            "body": "Tell us about your organisation, objectives and any dates or placements you have in mind."
          },
          {
            "title": "Proposal",
            "body": "We discuss availability, scope and commercial terms with you."
          },
          {
            "title": "Creative approval",
            "body": "We review your creative against our format and advertising policies."
          },
          {
            "title": "Live with reporting",
            "body": "Approved campaigns run in the agreed placements, with campaign reporting."
          }
        ],
        "showFaqs": true,
        "faqTitle": "Frequently asked questions",
        "faqs": [
          {
            "title": "Can I choose a particular placement?",
            "body": "Yes. Describe your preferred placements in your message. Dates and availability are confirmed during the proposal stage."
          },
          {
            "title": "Does advertising include editorial coverage?",
            "body": "No. Editorial decisions remain independent. An advertising enquiry does not guarantee coverage or acceptance of a contribution."
          },
          {
            "title": "Can I request a media kit?",
            "body": "Select the media kit option in the form. We will share approved material when it is available."
          }
        ]
      }
    }
  },
  {
    "key": "research",
    "name": "PSF Research",
    "path": "/research",
    "sections": [
      {
        "key": "hero",
        "label": "Page introduction",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 80,
            "min": 0
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "accent",
            "label": "Title accent",
            "kind": "text",
            "max": 160,
            "min": 0
          },
          {
            "key": "lede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ]
      },
      {
        "key": "actions",
        "label": "Hero actions",
        "fields": [
          {
            "key": "primary",
            "label": "Primary action",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary action",
            "kind": "link"
          }
        ]
      },
      {
        "key": "principles",
        "label": "Research principles",
        "fields": [
          {
            "key": "principles",
            "label": "Principles",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Description",
                "kind": "text",
                "max": 600,
                "min": 1
              }
            ],
            "max": 6,
            "min": 1
          }
        ]
      },
      {
        "key": "latest",
        "label": "Latest research",
        "fields": [
          {
            "key": "latestTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "latestLede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "latestLink",
            "label": "Action",
            "kind": "link"
          }
        ]
      },
      {
        "key": "formats",
        "label": "Formats",
        "fields": [
          {
            "key": "showFormats",
            "label": "Show contribution formats",
            "kind": "toggle"
          },
          {
            "key": "formatsTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "formats",
            "label": "Formats",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Description",
                "kind": "text",
                "max": 600,
                "min": 1
              }
            ],
            "max": 6,
            "min": 1
          },
          {
            "key": "guidance",
            "label": "Guidance action",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "process",
        "label": "Review process",
        "fields": [
          {
            "key": "showProcess",
            "label": "Show process",
            "kind": "toggle"
          },
          {
            "key": "processTitle",
            "label": "Heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "processLede",
            "label": "Introduction",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "processLink",
            "label": "Process guidance",
            "kind": "link"
          },
          {
            "key": "steps",
            "label": "Steps",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Heading",
                "kind": "text",
                "max": 200,
                "min": 1
              },
              {
                "key": "body",
                "label": "Description",
                "kind": "text",
                "max": 600,
                "min": 1
              }
            ],
            "max": 8,
            "min": 1
          },
          {
            "key": "bottomPrimary",
            "label": "Primary action",
            "kind": "link"
          },
          {
            "key": "bottomSecondary",
            "label": "Secondary action",
            "kind": "link"
          }
        ],
        "optional": true
      }
    ],
    "defaults": {
      "seo": {
        "title": "PSF Research",
        "description": "Original scholarship on defence, security and the forces shaping Pakistan and its region.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "PSF Research",
        "title": "Research that deepens understanding.",
        "accent": "",
        "lede": "Original scholarship on defence, security and the forces shaping Pakistan and its region.",
        "primary": {
          "label": "Submit a paper",
          "href": "/research/submit"
        },
        "secondary": {
          "label": "Browse research",
          "href": "/research/papers"
        },
        "principles": [
          {
            "title": "You keep the copyright",
            "body": "You grant PSF permission to publish your work."
          },
          {
            "title": "Independent peer review",
            "body": "An academic reviewer and a PSF reviewer assess new submissions. Reviewer identities remain confidential to authors; earlier manuscripts retain their recorded confidentiality rules."
          },
          {
            "title": "Free to read",
            "body": "Published research is accessible to every reader."
          }
        ],
        "latestTitle": "Latest research",
        "latestLede": "Papers accepted through PSF’s editorial and peer-review process.",
        "latestLink": {
          "label": "All research",
          "href": "/research/papers"
        },
        "showFormats": true,
        "formatsTitle": "Three ways to contribute",
        "formats": [
          {
            "title": "Research papers",
            "body": "Original evidence, a clear method and a contribution to the literature."
          },
          {
            "title": "Policy briefs",
            "body": "Focused analysis with evidence-based recommendations for decision-makers."
          },
          {
            "title": "Emerging Scholars",
            "body": "A pathway for students and early-career researchers, with the same review standards."
          }
        ],
        "guidance": {
          "label": "Submission guidance",
          "href": "/research/submit"
        },
        "showProcess": true,
        "processTitle": "From submission to publication",
        "processLede": "A considered process, with clear decisions at each stage.",
        "processLink": {
          "label": "How peer review works",
          "href": "/research/peer-review"
        },
        "steps": [
          {
            "title": "Submit",
            "body": "Prepare your manuscript, author details and declarations."
          },
          {
            "title": "Screening",
            "body": "An editor checks scope, originality and readiness for review."
          },
          {
            "title": "Peer review",
            "body": "An academic reviewer and a PSF reviewer assess new submissions; earlier manuscripts retain their recorded confidentiality rules."
          },
          {
            "title": "Publication",
            "body": "Accepted work moves to final editorial approval and publication."
          }
        ],
        "bottomPrimary": {
          "label": "Submit your research",
          "href": "/research/submit"
        },
        "bottomSecondary": {
          "label": "Contributor Agreement",
          "href": "/contributor-agreement"
        }
      }
    }
  },
  {
    "key": "home",
    "name": "Home",
    "path": "/",
    "sections": [
      {
        "key": "lead",
        "label": "Lead story and fallback",
        "fields": [
          {
            "key": "title",
            "label": "Lead section accessible name",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "fallbackTitle",
            "label": "Fallback heading",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "fallbackLede",
            "label": "Fallback description",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "fallbackLink",
            "label": "Fallback action",
            "kind": "link"
          }
        ]
      },
      {
        "key": "newsroom",
        "label": "Newsroom",
        "fields": [
          {
            "key": "showNewsroom",
            "label": "Show newsroom",
            "kind": "toggle"
          },
          {
            "key": "newsroomTitle",
            "label": "Newsroom title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "newsroomLink",
            "label": "Newsroom link",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "topics",
        "label": "Quick topic links",
        "fields": [
          {
            "key": "showQuickTopics",
            "label": "Show quick topics",
            "kind": "toggle"
          }
        ],
        "optional": true
      },
      {
        "key": "top",
        "label": "Top stories",
        "fields": [
          {
            "key": "showTopStories",
            "label": "Show top stories",
            "kind": "toggle"
          },
          {
            "key": "topStoriesTitle",
            "label": "Top stories title",
            "kind": "text",
            "max": 200,
            "min": 1
          }
        ],
        "optional": true
      },
      {
        "key": "latest",
        "label": "Latest coverage",
        "fields": [
          {
            "key": "latestTitle",
            "label": "Latest title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "latestLink",
            "label": "Latest link",
            "kind": "link"
          },
          {
            "key": "showMostRead",
            "label": "Show Most read section when readings exist",
            "kind": "toggle"
          },
          {
            "key": "mostReadTitle",
            "label": "Most read title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "recentTitle",
            "label": "Recent title",
            "kind": "text",
            "max": 200,
            "min": 1
          }
        ]
      },
      {
        "key": "coverage",
        "label": "Coverage map",
        "fields": [
          {
            "key": "showCoverage",
            "label": "Show coverage",
            "kind": "toggle"
          },
          {
            "key": "coverageEyebrow",
            "label": "Coverage eyebrow",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "coverageTitle",
            "label": "Coverage title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "coverageLede",
            "label": "Coverage lede",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "coverageAction",
            "label": "Coverage action",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "coverageHint",
            "label": "Coverage hint",
            "kind": "text",
            "max": 600,
            "min": 1
          }
        ],
        "optional": true
      },
      {
        "key": "desks",
        "label": "Topic desks",
        "fields": [
          {
            "key": "showDesks",
            "label": "Show desks",
            "kind": "toggle"
          }
        ],
        "optional": true
      },
      {
        "key": "reports",
        "label": "Reports",
        "fields": [
          {
            "key": "showReports",
            "label": "Show reports",
            "kind": "toggle"
          },
          {
            "key": "reportsTitle",
            "label": "Reports title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "reportsLede",
            "label": "Reports introduction (optional)",
            "kind": "text",
            "max": 600,
            "min": 0
          },
          {
            "key": "reportsLink",
            "label": "Reports link",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "research",
        "label": "Research",
        "fields": [
          {
            "key": "showResearch",
            "label": "Show research",
            "kind": "toggle"
          },
          {
            "key": "researchTitle",
            "label": "Research title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "researchLede",
            "label": "Research lede",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "researchLink",
            "label": "Research link",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "process",
        "label": "Research process",
        "fields": [
          {
            "key": "showProcess",
            "label": "Show process",
            "kind": "toggle"
          },
          {
            "key": "processTitle",
            "label": "Process title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "processLede",
            "label": "Process lede",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "steps",
            "label": "Process steps",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Step",
                "kind": "text",
                "max": 80,
                "min": 1
              }
            ],
            "max": 8,
            "min": 1
          },
          {
            "key": "processPrimary",
            "label": "Process primary",
            "kind": "link"
          },
          {
            "key": "processSecondary",
            "label": "Process secondary",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "videos",
        "label": "Videos",
        "fields": [
          {
            "key": "showVideos",
            "label": "Show videos",
            "kind": "toggle"
          },
          {
            "key": "videosTitle",
            "label": "Videos title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "videosLede",
            "label": "Videos introduction (optional)",
            "kind": "text",
            "max": 600,
            "min": 0
          },
          {
            "key": "videosLink",
            "label": "Videos link",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "social",
        "label": "Social channels",
        "fields": [
          {
            "key": "showSocial",
            "label": "Show social",
            "kind": "toggle"
          },
          {
            "key": "socialTitle",
            "label": "Social title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "showSocialLink",
            "label": "Show a link beside the social heading",
            "kind": "toggle"
          },
          {
            "key": "socialLink",
            "label": "Social link",
            "kind": "link"
          }
        ],
        "optional": true
      },
      {
        "key": "contribute",
        "label": "Contribute",
        "fields": [
          {
            "key": "showContribute",
            "label": "Show contribute",
            "kind": "toggle"
          },
          {
            "key": "writerTitle",
            "label": "Writer title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "writerLede",
            "label": "Writer lede",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "writerLink",
            "label": "Writer link",
            "kind": "link"
          },
          {
            "key": "researcherTitle",
            "label": "Researcher title",
            "kind": "text",
            "max": 200,
            "min": 1
          },
          {
            "key": "researcherLede",
            "label": "Researcher lede",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "researcherLink",
            "label": "Researcher link",
            "kind": "link"
          }
        ],
        "optional": true
      }
    ],
    "defaults": {
      "seo": {
        "title": "Home",
        "description": "Independent reporting and analysis on Pakistan's defence, geopolitics and national security, with in-depth reports, fact checks and photographs from PSF.",
        "shareImage": null
      },
      "fields": {
        "title": "Lead story and newsroom",
        "fallbackTitle": "Pakistan Strategic Forum",
        "fallbackLede": "Reporting, analysis and research on defence, security and the region.",
        "fallbackLink": {
          "label": "Explore topics",
          "href": "/topics"
        },
        "showNewsroom": true,
        "newsroomTitle": "Newsroom",
        "newsroomLink": {
          "label": "All updates",
          "href": "/newsroom"
        },
        "showQuickTopics": true,
        "showTopStories": true,
        "topStoriesTitle": "Top stories",
        "latestTitle": "Latest coverage",
        "latestLink": {
          "label": "View all",
          "href": "/latest"
        },
        "showMostRead": true,
        "mostReadTitle": "Most read this week",
        "recentTitle": "Just published",
        "showCoverage": true,
        "coverageEyebrow": "PSF Coverage",
        "coverageTitle": "Where we are reporting",
        "coverageLede": "Discover the places, regional relationships and security issues covered by PSF.",
        "coverageAction": "Open Global Watch",
        "coverageHint": "Select a location to explore its published coverage.",
        "showDesks": true,
        "showReports": true,
        "reportsTitle": "Reports",
        "reportsLede": "",
        "reportsLink": {
          "label": "All reports",
          "href": "/reports"
        },
        "showResearch": true,
        "researchTitle": "Research",
        "researchLede": "Original papers assessed by an academic and a PSF reviewer before independent final approval.",
        "researchLink": {
          "label": "View all",
          "href": "/research"
        },
        "showProcess": true,
        "processTitle": "Publish your research with PSF",
        "processLede": "Submit original work for editorial assessment and independent academic and PSF peer review.",
        "steps": [
          {
            "title": "Submit"
          },
          {
            "title": "Screening"
          },
          {
            "title": "Academic and PSF peer review"
          },
          {
            "title": "Publication"
          }
        ],
        "processPrimary": {
          "label": "Submit a paper",
          "href": "/research/submit"
        },
        "processSecondary": {
          "label": "How peer review works",
          "href": "/research/peer-review"
        },
        "showVideos": true,
        "videosTitle": "Videos",
        "videosLede": "",
        "videosLink": {
          "label": "All videos",
          "href": "/videos"
        },
        "showSocial": true,
        "socialTitle": "Follow Pakistan Strategic Forum",
        "showSocialLink": false,
        "socialLink": {
          "label": "Our official channels",
          "href": "/contact"
        },
        "showContribute": true,
        "writerTitle": "Write for us",
        "writerLede": "Analysis, explainers and opinion on defence, security and strategy, edited by our team.",
        "writerLink": {
          "label": "Apply as a writer",
          "href": "/join/article"
        },
        "researcherTitle": "Publish research",
        "researcherLede": "Contribute original research on the questions shaping Pakistan and its region.",
        "researcherLink": {
          "label": "Apply as a researcher",
          "href": "/join/research"
        }
      }
    }
  },
  {
    "key": "navigation",
    "name": "Navigation",
    "path": "/",
    "sections": [
      {
        "key": "about",
        "label": "About dropdown",
        "fields": [
          {
            "key": "aboutTitle",
            "label": "Menu label",
            "kind": "text",
            "max": 40,
            "min": 1
          },
          {
            "key": "aboutLinks",
            "label": "About links",
            "kind": "list",
            "fields": [
              {
                "key": "label",
                "label": "Label",
                "kind": "text",
                "max": 80,
                "min": 1
              },
              {
                "key": "href",
                "label": "Destination",
                "kind": "text",
                "max": 500,
                "min": 1
              }
            ],
            "max": 12,
            "min": 0
          }
        ]
      },
      {
        "key": "utility",
        "label": "Utility bar",
        "fields": [
          {
            "key": "utilityLeft",
            "label": "Left links",
            "kind": "list",
            "fields": [
              {
                "key": "label",
                "label": "Label",
                "kind": "text",
                "max": 80,
                "min": 1
              },
              {
                "key": "href",
                "label": "Destination",
                "kind": "text",
                "max": 500,
                "min": 1
              }
            ],
            "max": 3,
            "min": 0
          },
          {
            "key": "utilityRight",
            "label": "Right links",
            "kind": "list",
            "fields": [
              {
                "key": "label",
                "label": "Label",
                "kind": "text",
                "max": 80,
                "min": 1
              },
              {
                "key": "href",
                "label": "Destination",
                "kind": "text",
                "max": 500,
                "min": 1
              }
            ],
            "max": 3,
            "min": 0
          }
        ]
      },
      {
        "key": "actions",
        "label": "Header actions",
        "fields": [
          {
            "key": "writeLabel",
            "label": "Contributor action",
            "kind": "text",
            "max": 40,
            "min": 1
          },
          {
            "key": "signInLabel",
            "label": "Sign-in action",
            "kind": "text",
            "max": 40,
            "min": 1
          },
          {
            "key": "dashboardLabel",
            "label": "Dashboard action",
            "kind": "text",
            "max": 40,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Navigation",
        "description": "Header navigation and utility links.",
        "shareImage": null
      },
      "fields": {
        "aboutTitle": "About",
        "aboutLinks": [
          {
            "label": "About PSF",
            "href": "/about"
          },
          {
            "label": "Editorial policy",
            "href": "/editorial-policy"
          },
          {
            "label": "Publish with us",
            "href": "/write-for-psf"
          },
          {
            "label": "Videos",
            "href": "/videos"
          },
          {
            "label": "Where we are",
            "href": "/contact"
          },
          {
            "label": "Contact",
            "href": "/contact"
          }
        ],
        "utilityLeft": [
          {
            "label": "Global Watch",
            "href": "/global-watch"
          }
        ],
        "utilityRight": [
          {
            "label": "Advertise",
            "href": "/advertise"
          }
        ],
        "writeLabel": "Write for PSF",
        "signInLabel": "Sign in",
        "dashboardLabel": "Dashboard"
      }
    }
  },
  {
    "key": "footer",
    "name": "Footer",
    "path": "/",
    "sections": [
      {
        "key": "intro",
        "label": "Identity",
        "fields": [
          {
            "key": "mission",
            "label": "Mission line",
            "kind": "text",
            "max": 600,
            "min": 1
          },
          {
            "key": "action",
            "label": "Contributor action",
            "kind": "link"
          }
        ]
      },
      {
        "key": "columns",
        "label": "Footer columns",
        "fields": [
          {
            "key": "topicsTitle",
            "label": "Dynamic topic column title",
            "kind": "text",
            "max": 80,
            "min": 1
          },
          {
            "key": "columns",
            "label": "Static columns",
            "kind": "list",
            "fields": [
              {
                "key": "title",
                "label": "Column title",
                "kind": "text",
                "max": 80,
                "min": 1
              },
              {
                "key": "links",
                "label": "Links",
                "kind": "list",
                "fields": [
                  {
                    "key": "label",
                    "label": "Label",
                    "kind": "text",
                    "max": 80,
                    "min": 1
                  },
                  {
                    "key": "href",
                    "label": "Destination",
                    "kind": "text",
                    "max": 500,
                    "min": 1
                  }
                ],
                "max": 15,
                "min": 0
              }
            ],
            "max": 5,
            "min": 1
          }
        ]
      },
      {
        "key": "bottom",
        "label": "Bottom bar",
        "fields": [
          {
            "key": "copyright",
            "label": "Copyright text",
            "kind": "text",
            "max": 300,
            "min": 1,
            "hint": "Use {year} for the current year and {siteName} for the configured publication name."
          },
          {
            "key": "backToTop",
            "label": "Back to top label",
            "kind": "text",
            "max": 60,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Footer",
        "description": "Publication footer links and mission.",
        "shareImage": null
      },
      "fields": {
        "mission": "Defence, geopolitics and national security",
        "action": {
          "label": "Write for PSF",
          "href": "/join"
        },
        "topicsTitle": "Topics",
        "columns": [
          {
            "title": "Publications",
            "links": [
              {
                "label": "Latest coverage",
                "href": "/latest"
              },
              {
                "label": "Reports",
                "href": "/reports"
              },
              {
                "label": "Research",
                "href": "/research"
              },
              {
                "label": "Newsroom",
                "href": "/newsroom"
              },
              {
                "label": "Global Watch",
                "href": "/global-watch"
              },
              {
                "label": "Videos",
                "href": "/videos"
              },
              {
                "label": "Where we are",
                "href": "/contact"
              },
              {
                "label": "RSS feed",
                "href": "/feed.xml"
              }
            ]
          },
          {
            "title": "PSF",
            "links": [
              {
                "label": "About",
                "href": "/about"
              },
              {
                "label": "Editorial policy",
                "href": "/editorial-policy"
              },
              {
                "label": "Contributor agreement",
                "href": "/contributor-agreement"
              },
              {
                "label": "Publish with us",
                "href": "/write-for-psf"
              },
              {
                "label": "Contact",
                "href": "/contact"
              }
            ]
          },
          {
            "title": "Work with us",
            "links": [
              {
                "label": "Advertise with PSF",
                "href": "/advertise"
              },
              {
                "label": "Write an article",
                "href": "/join/article"
              },
              {
                "label": "Submit a paper",
                "href": "/research/submit"
              },
              {
                "label": "How peer review works",
                "href": "/research/peer-review"
              }
            ]
          },
          {
            "title": "Legal",
            "links": [
              {
                "label": "Privacy",
                "href": "/privacy"
              },
              {
                "label": "Cookies",
                "href": "/cookies"
              },
              {
                "label": "Disclaimer",
                "href": "/disclaimer"
              },
              {
                "label": "Copyright & takedown",
                "href": "/copyright"
              },
              {
                "label": "Terms of use",
                "href": "/terms"
              }
            ]
          }
        ],
        "copyright": "© 2019 to {year} {siteName}. All rights reserved.",
        "backToTop": "Top"
      }
    }
  },
  {
    "key": "not-found",
    "name": "404: Page not found",
    "path": "/cms-state/not-found",
    "sections": [
      {
        "key": "message",
        "label": "Message",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 100,
            "min": 1
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "description",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 1
          },
          {
            "key": "primary",
            "label": "Primary navigation",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary navigation",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "404: Page not found",
        "description": "The address may have changed. Search our coverage or explore the latest publications.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "404",
        "title": "This page could not be found",
        "description": "The address may have changed. Search our coverage or explore the latest publications.",
        "primary": {
          "label": "Latest coverage",
          "href": "/latest"
        },
        "secondary": {
          "label": "Topics",
          "href": "/topics"
        }
      }
    }
  },
  {
    "key": "gone",
    "name": "410: Publication removed",
    "path": "/cms-state/gone",
    "sections": [
      {
        "key": "message",
        "label": "Message",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 100,
            "min": 1
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "description",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 1
          },
          {
            "key": "primary",
            "label": "Primary navigation",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary navigation",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "410: Publication removed",
        "description": "You can explore our latest coverage or contact the editorial team if you need help.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "Publication unavailable",
        "title": "This publication is no longer available.",
        "description": "You can explore our latest coverage or contact the editorial team if you need help.",
        "primary": {
          "label": "Explore latest coverage",
          "href": "/latest"
        },
        "secondary": {
          "label": "Contact PSF",
          "href": "/contact"
        }
      }
    }
  },
  {
    "key": "server-error",
    "name": "500: Service error",
    "path": "/cms-state/server-error",
    "sections": [
      {
        "key": "message",
        "label": "Message",
        "fields": [
          {
            "key": "eyebrow",
            "label": "Eyebrow",
            "kind": "text",
            "max": 100,
            "min": 1
          },
          {
            "key": "title",
            "label": "Title",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "description",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 1
          },
          {
            "key": "primary",
            "label": "Primary navigation",
            "kind": "link"
          },
          {
            "key": "secondary",
            "label": "Secondary navigation",
            "kind": "link"
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "500: Service error",
        "description": "PSF is temporarily unavailable. Please try this page again in a moment.",
        "shareImage": null
      },
      "fields": {
        "eyebrow": "Please try again shortly",
        "title": "We couldn’t load this page.",
        "description": "PSF is temporarily unavailable. Please try this page again in a moment.",
        "primary": {
          "label": "Explore latest coverage",
          "href": "/latest"
        },
        "secondary": {
          "label": "Contact PSF",
          "href": "/contact"
        }
      }
    }
  },
  {
    "key": "verification",
    "name": "Verify page messages",
    "path": "/verify/invalid",
    "sections": [
      {
        "key": "active",
        "label": "Active card state",
        "fields": [
          {
            "key": "activeTitle",
            "label": "Heading",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "activeBody",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 0
          }
        ]
      },
      {
        "key": "inactive",
        "label": "Inactive card state",
        "fields": [
          {
            "key": "inactiveTitle",
            "label": "Heading",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "inactiveBody",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 0
          }
        ]
      },
      {
        "key": "unknown",
        "label": "Unknown card state",
        "fields": [
          {
            "key": "unknownTitle",
            "label": "Heading",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "unknownBody",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 0
          }
        ]
      },
      {
        "key": "limited",
        "label": "Limited card state",
        "fields": [
          {
            "key": "limitedTitle",
            "label": "Heading",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "limitedBody",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 0
          }
        ]
      },
      {
        "key": "unavailable",
        "label": "Unavailable card state",
        "fields": [
          {
            "key": "unavailableTitle",
            "label": "Heading",
            "kind": "text",
            "max": 160,
            "min": 1
          },
          {
            "key": "unavailableBody",
            "label": "Message",
            "kind": "text",
            "max": 1000,
            "min": 0
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Verify page messages",
        "description": "Verify a Pakistan Strategic Forum identification card.",
        "shareImage": null
      },
      "fields": {
        "activeTitle": "Verified",
        "activeBody": "This card was issued by Pakistan Strategic Forum and is currently valid.",
        "inactiveTitle": "Not valid",
        "inactiveBody": "This card is not currently active. If you were presented with this card, please contact PSF.",
        "unknownTitle": "We could not verify this card.",
        "unknownBody": "",
        "limitedTitle": "Please wait before trying again.",
        "limitedBody": "Too many verification requests. Wait one minute, then reload this page.",
        "unavailableTitle": "Verification is temporarily unavailable.",
        "unavailableBody": "We cannot confirm this card’s status right now. Please reload this page in a moment."
      }
    }
  },
  {
    "key": "maintenance",
    "name": "Maintenance page",
    "path": "/maintenance",
    "sections": [
      {
        "key": "actions",
        "label": "Maintenance controls",
        "fields": [
          {
            "key": "retryLabel",
            "label": "Retry label",
            "kind": "text",
            "max": 60,
            "min": 1
          },
          {
            "key": "signInLabel",
            "label": "Staff sign-in label",
            "kind": "text",
            "max": 60,
            "min": 1
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Maintenance page",
        "description": "Maintenance presentation. The mode and approved message are managed in Settings → Maintenance.",
        "shareImage": null
      },
      "fields": {
        "retryLabel": "Try again",
        "signInLabel": "Staff sign in"
      }
    }
  },
  {
    "key": "branding",
    "name": "Brand artwork",
    "path": "/",
    "sections": [
      {
        "key": "artwork",
        "label": "Publication artwork",
        "fields": [
          {
            "key": "logoLight",
            "label": "Logo for light backgrounds",
            "kind": "image",
            "mimes": [
              "image/svg+xml",
              "image/png",
              "image/webp"
            ],
            "hint": "Approved SVG, PNG or WebP artwork with a transparent background. Source SVGs are restricted to safe shapes."
          },
          {
            "key": "logoDark",
            "label": "Logo for dark backgrounds",
            "kind": "image",
            "mimes": [
              "image/svg+xml",
              "image/png",
              "image/webp"
            ],
            "hint": "Approved light logo for the dark footer. Leave empty to retain the existing emblem."
          },
          {
            "key": "favicon",
            "label": "Favicon",
            "kind": "image",
            "mimes": [
              "image/png"
            ],
            "exactWidth": 512,
            "exactHeight": 512,
            "hint": "Exactly 512 × 512 pixels, PNG."
          },
          {
            "key": "defaultShare",
            "label": "Default share image",
            "kind": "image",
            "mimes": [
              "image/png",
              "image/jpeg"
            ],
            "minWidth": 1200,
            "minHeight": 630,
            "hint": "1200 × 630 pixels, JPG or PNG, up to 1 MB."
          }
        ]
      }
    ],
    "defaults": {
      "seo": {
        "title": "Brand artwork",
        "description": "Approved publication artwork for the header, footer, browser tab and link previews.",
        "shareImage": null
      },
      "fields": {
        "logoLight": null,
        "logoDark": null,
        "favicon": null,
        "defaultShare": null
      }
    }
  }
];

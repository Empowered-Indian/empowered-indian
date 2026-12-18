// Long-form MPLADS guides. Plain data, rendered by the React <GuidePage /> and written
// into the prerendered HTML by scripts/prerender.mjs, so both always say the same thing.
//
// Text may contain links as [label](/path) or [label](https://...). Facts here follow
// the MPLADS guidelines as summarised on /faq; keep the two in step.

import { SITE_URL, breadcrumbList } from '../utils/seoContent.js'

const faqJsonLd = (path, faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  url: `${SITE_URL}${path}`,
  mainEntity: faqs.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    // Strip the [label](url) link syntax for the structured-data copy.
    acceptedAnswer: { '@type': 'Answer', text: a.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') },
  })),
})

const breadcrumbs = (path, name) =>
  breadcrumbList([
    { name: 'Home', path: '/' },
    { name: 'MPLADS', path: '/mplads' },
    { name, path },
  ])

const WHAT_IS_PATH = '/mplads/guides/what-is-mplads'
const WHAT_IS_FAQS = [
  {
    q: 'How much MPLADS fund does an MP get per year?',
    a: 'Each MP is entitled to ₹5 crore a year under MPLADS. The amount has been ₹5 crore since 2011-12.',
  },
  {
    q: 'Who decides how MPLADS money is spent?',
    a: 'The MP recommends works. The District Authority checks that each work is allowed, sanctions it and gets it built through an implementing agency, and pays for it from the MP fund.',
  },
  {
    q: 'Where can a Lok Sabha MP spend MPLADS funds?',
    a: 'Elected Lok Sabha MPs recommend works in their own constituency. Elected Rajya Sabha MPs recommend works in the state they were elected from, and nominated MPs can recommend works anywhere in India.',
  },
  {
    q: 'Does unspent MPLADS money lapse?',
    a: 'No. MPLADS funds are non-lapsable: money not spent in one year is carried forward.',
  },
  {
    q: 'How can I check how much my MP has spent?',
    a: 'Find your MP on [All MPs](/mplads/mps) or your state on [All states](/mplads/states) to see the amount allocated, the amount spent and every work recommended and completed.',
  },
]

const PORTAL_PATH = '/mplads/guides/mplads-portal-login'
const PORTAL_FAQS = [
  {
    q: 'What is the official MPLADS portal?',
    a: 'The Ministry of Statistics and Programme Implementation (MoSPI) runs the official MPLADS portal at mplads.mospi.gov.in. Empowered Indian is an independent site that compiles and explains this public data; it is not the official portal.',
  },
  {
    q: 'Who needs an MPLADS login?',
    a: 'Logins are for the people who run the scheme: MPs and their offices, District Authorities and implementing agencies, who recommend, sanction, execute and pay for works. Citizens do not need a login to look up how an MP spent the fund.',
  },
  {
    q: 'Why does MPLADS show up with SBI?',
    a: 'MPLADS funds are handled through bank accounts at the State Bank of India (SBI), which is why SBI pages appear when people search for MPLADS. Payment questions about a specific work go to the District Authority that sanctioned it.',
  },
  {
    q: 'How do I see my MP’s MPLADS works without logging in?',
    a: 'Search for your MP on [All MPs](/mplads/mps) or open [Find projects in your area](/mplads/track-area) and pick your constituency to see every work, its cost and its status.',
  },
]

export const GUIDES = [
  {
    path: WHAT_IS_PATH,
    linkLabel: 'What is MPLADS?',
    heading: 'What is MPLADS? How the MP fund works',
    intro:
      'MPLADS, the Members of Parliament Local Area Development Scheme, gives every MP ₹5 crore a year to recommend local development works such as roads, school buildings, drinking water and health facilities. Here is how the money is allocated, who decides how it is spent, and how to check what your MP has done with it.',
    seo: {
      title: 'What is MPLADS? MP fund rules and ₹5 crore per year, explained',
      description:
        'MPLADS explained: each MP gets ₹5 crore a year for local development works. Who decides spending, what it can pay for, SC/ST rules, and how to check your MP.',
      path: WHAT_IS_PATH,
      type: 'article',
      jsonLd: [breadcrumbs(WHAT_IS_PATH, 'What is MPLADS?'), faqJsonLd(WHAT_IS_PATH, WHAT_IS_FAQS)],
    },
    sections: [
      {
        heading: 'MPLADS in short',
        blocks: [
          {
            p: 'The Members of Parliament Local Area Development Scheme (MPLADS) is a central government scheme, started in December 1993 and run by the Ministry of Statistics and Programme Implementation (MoSPI). It lets each Member of Parliament recommend development works for their area, paid for from a fixed yearly fund.',
          },
          {
            p: 'The MP only recommends works. The District Authority checks each recommendation against the scheme rules, sanctions it, has it built through an implementing agency such as a municipality, panchayat or government department, and pays for it.',
          },
        ],
      },
      {
        heading: 'How much MPLADS fund does an MP get per year?',
        blocks: [
          {
            p: 'Each MP is entitled to ₹5 crore a year. The amount has grown over time:',
          },
          {
            ul: [
              '₹5 lakh in 1993-94, when the scheme began',
              '₹1 crore from 1994-95',
              '₹2 crore from 1998-99',
              '₹5 crore from 2011-12 onwards',
            ],
          },
          {
            p: 'An MP who serves only part of a year gets part of the money: nothing for less than 3 months, half for 3 to 9 months, and the full amount for more than 9 months.',
          },
          {
            p: 'The scheme was suspended from 6 April 2020 to 9 November 2021 so the money could go to the COVID-19 response. No funds were given for 2020-21, and ₹2 crore per MP was given for the rest of 2021-22.',
          },
          {
            p: 'MPLADS money does not lapse: what is not spent in a year is carried forward.',
          },
        ],
      },
      {
        heading: 'Where can an MP spend the fund?',
        blocks: [
          {
            ul: [
              'Elected Lok Sabha MPs: works in their own constituency.',
              'Elected Rajya Sabha MPs: works anywhere in the state that elected them.',
              'Nominated MPs: works anywhere in India.',
              'Elected MPs can also recommend up to ₹25 lakh a year of works outside their area.',
              'For a calamity of severe nature declared by the Government of India, any MP can give up to ₹1 crore anywhere in the country.',
            ],
          },
          {
            p: 'At least 15% of each year’s entitlement must go to areas with a Scheduled Caste population and at least 7.5% to areas with a Scheduled Tribe population.',
          },
        ],
      },
      {
        heading: 'What can MPLADS pay for?',
        blocks: [
          {
            p: 'The fund pays for durable community assets that stay in public ownership: roads and bridges, school and college buildings, drinking water, sanitation, health centres, community halls, street lights, sports facilities and similar works. Repairs are allowed up to ₹50 lakh per MP per year.',
          },
          {
            p: 'It cannot pay for religious buildings, private or commercial property, works named after people, grants or loans, buying land, salaries or other recurring costs, or welcome gates.',
          },
          {
            p: 'The District Authority should sanction or reject a recommendation within 45 days, and most works should be finished within a year of sanction. See the [MPLADS FAQ](/faq) for more of the rules.',
          },
        ],
      },
      {
        heading: 'How to check what your MP has spent',
        blocks: [
          {
            ul: [
              'Find your MP on [All MPs](/mplads/mps) to see the amount allocated, the amount spent and each work recommended and completed.',
              'Open your state on [All states](/mplads/states) to compare every MP from it.',
              'Use [Find projects in your area](/mplads/track-area) to list the works in your constituency.',
              'Put two MPs side by side on [Compare](/mplads/compare).',
            ],
          },
          {
            p: 'Empowered Indian compiles these figures from the official MPLADS portal. For how we read them, see [MPLADS portal, login and official data](/mplads/guides/mplads-portal-login).',
          },
        ],
      },
    ],
    faqs: WHAT_IS_FAQS,
  },
  {
    path: PORTAL_PATH,
    linkLabel: 'MPLADS portal and login guide',
    heading: 'MPLADS portal, login and official data: a citizen’s guide',
    intro:
      'Looking for the MPLADS portal or the MPLADS login? This guide explains which official sites exist, who the logins are for, and how to see your MP’s works and spending without logging in anywhere.',
    seo: {
      title: 'MPLADS portal and login: official sites and how to check your MP',
      description:
        'Which MPLADS portal is official, who uses the MPLADS login (MPs, districts, agencies), why SBI is involved, and how to see your MP’s works without logging in.',
      path: PORTAL_PATH,
      type: 'article',
      jsonLd: [
        breadcrumbs(PORTAL_PATH, 'MPLADS portal and login guide'),
        faqJsonLd(PORTAL_PATH, PORTAL_FAQS),
      ],
    },
    sections: [
      {
        heading: 'The official MPLADS sites',
        blocks: [
          {
            p: 'MPLADS is run by the Ministry of Statistics and Programme Implementation (MoSPI). The official sources are:',
          },
          {
            ul: [
              'The MPLADS portal at [mplads.mospi.gov.in](https://mplads.mospi.gov.in), where works are recommended, sanctioned and tracked, and where public reports are published.',
              'MoSPI’s scheme pages at [mospi.gov.in](https://mospi.gov.in), with the guidelines and circulars.',
              'Your District Authority (usually the District Collector or Deputy Commissioner’s office), which sanctions and pays for every work in the district.',
            ],
          },
          {
            p: 'Empowered Indian is an independent, open-source project. It is not a government website and has no login for MPs or officials.',
          },
        ],
      },
      {
        heading: 'Who the MPLADS login is for',
        blocks: [
          {
            p: 'The login on the official portal is for the people who run the scheme:',
          },
          {
            ul: [
              'MPs and their offices, to recommend works.',
              'District Authorities, to check, sanction and monitor works and release payments.',
              'Implementing agencies, to report progress and completion.',
            ],
          },
          {
            p: 'If you are one of these users and cannot log in, contact your District Authority or MoSPI’s MPLADS division. Citizens do not need a login to see how the fund was used.',
          },
        ],
      },
      {
        heading: 'Why SBI shows up with MPLADS',
        blocks: [
          {
            p: 'MPLADS money is held and paid out through bank accounts at the State Bank of India (SBI), so SBI pages often appear in searches for MPLADS. Payments for a particular work are made by the District Authority that sanctioned it, so that office is the one to ask about a payment.',
          },
        ],
      },
      {
        heading: 'See your MP’s works and spending without logging in',
        blocks: [
          {
            ul: [
              'Search for your MP on [All MPs](/mplads/mps), or browse by state on [All states](/mplads/states).',
              'On your MP’s page, open Projects to see every work with its cost, year and payments.',
              'Use [Find projects in your area](/mplads/track-area) to list the works in a constituency.',
              'Compare MPs side by side on [Compare](/mplads/compare).',
            ],
          },
          {
            p: 'The figures are compiled from the official MPLADS portal and refreshed regularly. If something looks wrong, [report an issue](/mplads/report). New to the scheme? Read [What is MPLADS?](/mplads/guides/what-is-mplads).',
          },
        ],
      },
    ],
    faqs: PORTAL_FAQS,
  },
]

/** Splits "text [label](href) text" into [{ text }, { label, href }, ...]. */
export const parseInlineLinks = text => {
  const parts = []
  const pattern = /\[([^\]]+)\]\(([^)\s]+)\)/g
  let last = 0
  let match
  while ((match = pattern.exec(text))) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ label: match[1], href: match[2] })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}

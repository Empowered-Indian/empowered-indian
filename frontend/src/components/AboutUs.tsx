import { Link } from 'react-router-dom'
import Seo from './common/Seo'
import { StaticPage, PROSE, BACK_LINK, TEXT_LINK } from './common/StaticPage'
import { cn } from '@/lib/utils'

function AboutUs() {
  return (
    <>
      <Seo
        title="About Us"
        description="Empowered Indian is a citizen-first transparency platform that makes Indian government data, from MPLADS fund utilisation to MP profiles, visible, searchable and accountable."
        path="/about-us"
      />
      <StaticPage title="About Us">
        <section className="mb-12">
          <p className="m-0 font-display text-[1.375rem] font-medium italic leading-relaxed text-foreground max-sm:text-[1.2rem]">
            At <strong>Empowered Indian</strong>, we believe democracy works best when citizens have
            access to clear, reliable, and actionable information about their government. Our
            mission is simple yet ambitious: to make our government visible, searchable, and
            accountable.
          </p>
        </section>

        <section className={PROSE}>
          <h2>What We Do</h2>
          <p>
            We aggregate and present public data, from Parliament to Panchayats, in a way that's
            easy for anyone to explore. From tracking MPLADS and MLALADS fund utilization, to
            uncovering project progress, budgets, and key decision-makers, our platform transforms
            scattered data into transparent, interactive dashboards.
          </p>
          <p>
            We're not just building a website. We're building a civic movement. By combining open
            data, technology, and citizen participation, we aim to bridge the gap between government
            actions and public awareness.
          </p>
        </section>

        <section className={PROSE}>
          <h2>Our Vision</h2>
          <div className="relative rounded-xl bg-foreground p-7 sm:p-10">
            <span
              aria-hidden="true"
              className="absolute left-4 top-1 select-none font-display text-[5rem] leading-none text-amber-500/40 sm:left-6 sm:top-2"
            >
              &ldquo;
            </span>
            <p className="relative m-0 font-display text-[1.375rem] font-medium italic leading-normal text-slate-50/85">
              An India where every citizen can hold their leaders accountable, track public
              spending, and contribute to building a transparent democracy.
            </p>
          </div>
        </section>

        <section className={PROSE}>
          <h2>Our Approach</h2>
          <div className="mt-6 grid overflow-hidden rounded-xl border sm:grid-cols-3 sm:divide-x max-sm:divide-y">
            <div className="bg-card p-6 transition-colors hover:bg-slate-50 sm:p-7">
              <h3 className="mb-2 font-display text-lg font-semibold leading-snug text-foreground">
                Data Transparency
              </h3>
              <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                Aggregating official datasets and making them accessible to everyone.
              </p>
            </div>
            <div className="bg-card p-6 transition-colors hover:bg-slate-50 sm:p-7">
              <h3 className="mb-2 font-display text-lg font-semibold leading-snug text-foreground">
                Citizen Engagement
              </h3>
              <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                Providing tools to report, review, and collaborate on civic issues.
              </p>
            </div>
            <div className="bg-card p-6 transition-colors hover:bg-slate-50 sm:p-7">
              <h3 className="mb-2 font-display text-lg font-semibold leading-snug text-foreground">
                Actionable Insights
              </h3>
              <p className="m-0 text-sm leading-relaxed text-muted-foreground">
                Turning raw numbers into stories that drive meaningful change.
              </p>
            </div>
          </div>
        </section>

        <section className={PROSE}>
          <h2>Who We Serve</h2>
          <p>
            Whether you're a concerned citizen, a journalist, a student, an RTI activist, or a
            researcher, Empowered Indian equips you with the tools to ask the right questions and
            demand better governance.
          </p>
          <ul>
            <li>
              <strong>Citizens:</strong> Track your MP's performance and local development projects
            </li>
            <li>
              <strong>Journalists:</strong> Access data-driven stories about government spending and
              accountability
            </li>
            <li>
              <strong>Researchers & Students:</strong> Analyze trends in governance and public
              policy
            </li>
            <li>
              <strong>RTI Activists:</strong> Find data patterns to guide targeted information
              requests
            </li>
            <li>
              <strong>Civil Society:</strong> Monitor government performance and advocate for
              transparency
            </li>
          </ul>
        </section>

        <section className={PROSE}>
          <h2>Our Current Focus: MPLADS Dashboard</h2>
          <p>
            Our first major initiative is the <Link to="/mplads">MPLADS Dashboard</Link>, which
            provides comprehensive analysis of the Member of Parliament Local Area Development
            Scheme. This tool allows you to:
          </p>
          <ul>
            <li>Track fund utilization across all 543 Lok Sabha and Rajya Sabha constituencies</li>
            <li>Compare MP performance and project completion rates</li>
            <li>Explore development projects by category and location</li>
            <li>Analyze spending patterns and identify trends</li>
            <li>Export data for further research and analysis</li>
          </ul>
        </section>

        <section className={PROSE}>
          <h2>Data Sources & Methodology</h2>
          <p>
            We source our data exclusively from official government portals and public datasets,
            including:
          </p>
          <ul>
            <li>Ministry of Statistics and Programme Implementation (MPLADS Portal)</li>
            <li>Election Commission of India</li>
            <li>Parliament of India databases</li>
            <li>State government transparency portals</li>
          </ul>
          <p>
            All data undergoes rigorous cleaning and standardization to ensure consistency and
            accuracy. We welcome feedback on our methodologies and are working to improve our data
            processing documentation.
          </p>
        </section>

        <section className={PROSE}>
          <h2>Technology & Platform</h2>
          <p>
            Empowered Indian is built on modern web technologies with a focus on performance,
            accessibility, and user experience. Our platform is designed to handle large datasets
            efficiently while providing an intuitive interface for citizens to explore government
            data.
          </p>
          <p>
            Our platform features real-time data processing, interactive visualizations, and robust
            API endpoints for developers and researchers who want to access structured government
            data.
          </p>
        </section>

        <section className={PROSE}>
          <h2>Future Roadmap</h2>
          <p>While we start with MPLADS, our vision extends far beyond. We're working on:</p>
          <ul>
            <li>
              <strong>MLALADS Dashboard:</strong> State-level MLA fund tracking
            </li>
            <li>
              <strong>Budget Tracker:</strong> Union and state budget allocation analysis
            </li>
            <li>
              <strong>Policy Impact Monitor:</strong> Tracking implementation of government schemes
            </li>
            <li>
              <strong>Constituency Report Cards:</strong> Comprehensive development scorecards
            </li>
            <li>
              <strong>Citizen Feedback Portal:</strong> Direct reporting and grievance tracking
            </li>
          </ul>
        </section>

        <section className={PROSE}>
          <h2>Get Involved</h2>
          <p>Empowered Indian is a community-driven initiative. We welcome contributions from:</p>
          <ul>
            <li>
              <strong>Data Enthusiasts:</strong> Help us identify new datasets and improve our
              analysis
            </li>
            <li>
              <strong>Developers:</strong> Use our APIs and suggest technical improvements
            </li>
            <li>
              <strong>Civic Activists:</strong> Share insights and help us prioritize features
            </li>
            <li>
              <strong>Researchers:</strong> Collaborate on studies and policy recommendations
            </li>
            <li>
              <strong>Citizens:</strong> Use our tools, share feedback, and spread awareness
            </li>
          </ul>
        </section>

        <section className={PROSE}>
          <h2>Contact & Connect</h2>
          <p>
            We'd love to hear from you. Whether you have questions, suggestions, or want to
            collaborate:
          </p>
          <ul>
            <li>
              Email: <a href="mailto:roshan@empoweredindian.in">roshan@empoweredindian.in</a>
            </li>
            <li>
              Twitter:{' '}
              <a href="https://twitter.com/roshanasingh6" target="_blank" rel="noopener noreferrer">
                @roshanasingh6
              </a>
            </li>
            <li>
              For technical questions: Check our <Link to="/faq">FAQ section</Link>
            </li>
            <li>For media inquiries: Please reach out via email</li>
          </ul>
        </section>

        <section className="mt-12">
          <div className="rounded-xl bg-foreground px-5 py-9 text-center sm:px-14 sm:py-14">
            <h2 className="mb-5 font-display text-[1.75rem] font-semibold leading-tight text-slate-50/90">
              Together, We Can Make Accountability a Habit
            </h2>
            <p className="mb-4 text-[0.9375rem] leading-[1.7] text-slate-50/60">
              Join us in building a more transparent India. Start by exploring our{' '}
              <Link
                to="/mplads"
                className="whitespace-nowrap rounded-md bg-amber-500 px-3 py-1.5 font-semibold text-foreground no-underline transition-colors hover:bg-amber-400"
              >
                MPLADS Dashboard
              </Link>{' '}
              and discovering what your elected representatives are doing with public funds.
            </p>
            <p className="mt-5 font-display text-lg font-semibold italic text-slate-50/70">
              <strong>Empowered Indian</strong> — Because informed citizens build a stronger nation.
            </p>
          </div>
        </section>

        <div className="mt-12 border-t pt-8">
          <p className="text-[0.9375rem] text-muted-foreground">
            Learn more about our data practices in our{' '}
            <Link to="/privacy-policy" className={TEXT_LINK}>
              Privacy Policy
            </Link>{' '}
            and{' '}
            <Link to="/terms-of-service" className={TEXT_LINK}>
              Terms of Service
            </Link>
            .
          </p>
          <Link to="/" className={cn(BACK_LINK, 'mt-4')}>
            ← Return to Home
          </Link>
        </div>
      </StaticPage>
    </>
  )
}

export default AboutUs

import * as React from 'react'
import { Link } from 'react-router-dom'

import Seo from '../../common/Seo'
import { PROSE } from '../../common/StaticPage'
import BrowseByState from '../../common/BrowseByState'
import { PageHeader } from '@/components/common/page'
import { GUIDES, parseInlineLinks } from '../../../content/guides.js'

type Guide = (typeof GUIDES)[number]

/** Text with [label](href) links: internal paths become router links. */
const RichText = ({ text }: { text: string }) => (
  <>
    {parseInlineLinks(text).map((part, index) =>
      'href' in part ? (
        part.href.startsWith('/') ? (
          <Link key={index} to={part.href}>
            {part.label}
          </Link>
        ) : (
          <a key={index} href={part.href} target="_blank" rel="noopener noreferrer">
            {part.label}
          </a>
        )
      ) : (
        <React.Fragment key={index}>{part.text}</React.Fragment>
      )
    )}
  </>
)

/** Long-form MPLADS guide (content in src/content/guides.js, prerendered at build time). */
const GuidePage = ({ path }: { path: string }) => {
  const guide = GUIDES.find(item => item.path === path) as Guide

  return (
    <div className="w-full min-w-0">
      <Seo {...guide.seo} />
      <PageHeader title={guide.heading} />
      <article className="max-w-[760px]">
        <p className="mb-8 text-base leading-[1.7] text-muted-foreground">{guide.intro}</p>
        {guide.sections.map(section => (
          <section key={section.heading} className={PROSE}>
            <h2>{section.heading}</h2>
            {section.blocks.map((block, index) =>
              'ul' in block ? (
                <ul key={index}>
                  {block.ul.map(item => (
                    <li key={item}>
                      <RichText text={item} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p key={index}>
                  <RichText text={block.p} />
                </p>
              )
            )}
          </section>
        ))}
        <section className={PROSE}>
          <h2>Frequently asked questions</h2>
          {guide.faqs.map(faq => (
            <React.Fragment key={faq.q}>
              <h3>{faq.q}</h3>
              <p>
                <RichText text={faq.a} />
              </p>
            </React.Fragment>
          ))}
        </section>
      </article>
      <BrowseByState className="mt-10" />
    </div>
  )
}

export default GuidePage

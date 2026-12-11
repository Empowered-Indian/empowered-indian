import { StatGroup, type StatItem } from '@/components/common/page'
import { formatCount, formatPercent } from '@/components/common/data'

type ProjectStatusData = {
  totalRecommended?: number
  totalInProgress?: number
  totalCompleted?: number
}

// `bare` (default): just the numbers, for use inside a parent section card.
// Pass bare={false} for a standalone block with its own heading and card.
const ProjectStatusCards = ({
  data = {},
  bare = true,
}: {
  data?: ProjectStatusData
  bare?: boolean
}) => {
  const { totalRecommended = 0, totalInProgress = 0, totalCompleted = 0 } = data

  const share = (value: number) =>
    formatPercent(totalRecommended > 0 ? (value / totalRecommended) * 100 : 0)

  const cards: { title: string; value: number; percentage: string | null; description: string }[] =
    [
      {
        title: 'Recommended',
        value: totalRecommended,
        percentage: null,
        description: 'Projects recommended by MPs',
      },
      {
        title: 'In Progress',
        value: totalInProgress,
        percentage: share(totalInProgress),
        description: 'Projects awaiting completion',
      },
      {
        title: 'Completed',
        value: totalCompleted,
        percentage: share(totalCompleted),
        description: 'Projects successfully completed',
      },
    ]

  const items: StatItem[] = cards.map(card => ({
    label: card.title,
    value: formatCount(card.value),
    hint: (
      <>
        {card.percentage !== null && (
          <span className="num block font-medium text-foreground">
            {card.percentage} of recommended
          </span>
        )}
        <span className="block">{card.description}</span>
      </>
    ),
  }))

  if (bare) {
    return <StatGroup items={items} className="rounded-none border-0 bg-transparent" />
  }

  return (
    <section className="my-6 space-y-3">
      <h3 className="font-sans text-base font-semibold">Project Status Overview</h3>
      <StatGroup items={items} />
    </section>
  )
}

export default ProjectStatusCards

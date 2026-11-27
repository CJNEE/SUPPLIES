import Icon from '../components/Icon'
import { PageHeader } from '../components/ui'

export default function Placeholder({ title }) {
  return (
    <>
      <PageHeader title={title} />
      <div className="card flex flex-col items-center justify-center p-16 text-center">
        <Icon name="cog" className="mb-3 h-10 w-10 text-slate-300" />
        <div className="text-lg font-semibold text-slate-700">Coming soon</div>
        <p className="mt-1 text-sm text-slate-500">This module is planned for a later sprint.</p>
      </div>
    </>
  )
}

import { JSX, useState } from 'react'
import { MdExpandLess, MdExpandMore } from 'react-icons/md'
import { ContractListProps, MethodAbiProps } from '@renderer/types/contract'
import { MethodContent } from './MethodContent/MethodContent'

interface Props {
  method: MethodAbiProps
  contract: ContractListProps
}

export function MethodItem({ method, contract }: Props): JSX.Element {
  const [openMethod, setOpenMethod] = useState(false)

  return (
    <div className="flex flex-col w-full px-3 py-2 rounded-xl bg-card-2 border border-border">
      <button
        className="flex items-center justify-between gap-2 text-white text-sm font-mono hover:cursor-pointer"
        onClick={() => setOpenMethod((value) => !value)}
      >
        <span className="truncate">{method.name}</span>
        {openMethod ? <MdExpandLess size={18} /> : <MdExpandMore size={18} />}
      </button>

      {openMethod && <MethodContent method={method} contract={contract} />}
    </div>
  )
}

import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { GoTo, Intro, Step, Steps, Text } from './shared'

const STEPS = ['write', 'files', 'compile', 'publish', 'open', 'verify'] as const

export function PublishContractTutorial(): JSX.Element {
  const { t } = useTranslation()

  return (
    <ScreenPage pageTitle={t('tutorials.list.publishContract.title')} showBack>
      <div className="max-w-[820px] flex flex-col gap-4">
        <Intro title={t('tutorials.publishContract.introTitle')}>
          <Text>{t('tutorials.publishContract.introText')}</Text>
          <Text>{t('tutorials.publishContract.introWarning')}</Text>
        </Intro>
        <Steps>
          {STEPS.map((key, i) => (
            <Step key={key} index={i + 1} title={t(`tutorials.publishContract.${key}Title`)}>
              <Text>{t(`tutorials.publishContract.${key}Text`)}</Text>
              {key === 'files' && <GoTo path="/deploy" label={t('deploy.title')} />}
            </Step>
          ))}
        </Steps>
      </div>
    </ScreenPage>
  )
}

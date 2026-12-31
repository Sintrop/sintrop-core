import { JSX } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { GoTo, Intro, Step, Steps, Text } from './shared'

export function FirstStepsTutorial(): JSX.Element {
  const { t } = useTranslation()

  return (
    <ScreenPage pageTitle={t('tutorials.list.firstSteps.title')} showBack>
      <div className="max-w-[820px] flex flex-col gap-4">
        <Intro title={t('tutorials.firstSteps.introTitle')}>
          <Text>{t('tutorials.firstSteps.introText')}</Text>
        </Intro>
        <Steps>
          <Step index={1} title={t('tutorials.firstSteps.walletTitle')}>
            <Text>{t('tutorials.firstSteps.walletText')}</Text>
            <Text>{t('tutorials.firstSteps.walletPhrase')}</Text>
          </Step>
          <Step index={2} title={t('tutorials.firstSteps.connectTitle')}>
            <Text>{t('tutorials.firstSteps.connectText')}</Text>
          </Step>
          <Step index={3} title={t('tutorials.firstSteps.gasTitle')}>
            <Text>{t('tutorials.firstSteps.gasText')}</Text>
            <GoTo
              path="/apps/sin-gas-distributor"
              label={t('tutorials.firstSteps.openDistributor')}
            />
            <Text>{t('tutorials.firstSteps.gasOther')}</Text>
            <GoTo path="/tutorials/mining" label={t('tutorials.list.mining.title')} />
          </Step>
          <Step index={4} title={t('tutorials.firstSteps.useTitle')}>
            <Text>{t('tutorials.firstSteps.useText')}</Text>
            <div className="flex flex-wrap gap-3">
              <GoTo path="/my-tokens" label={t('menu.myTokens')} />
              <GoTo path="/apps" label={t('menu.apps')} />
            </div>
          </Step>
        </Steps>
      </div>
    </ScreenPage>
  )
}

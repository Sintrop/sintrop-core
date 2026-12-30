import { JSX, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ScreenPage } from '@renderer/components/ScreenPage/ScreenPage'
import { useLatestBlock } from '@renderer/explorer/hooks'
import { useLatestRelease } from '@renderer/hooks/useLatestRelease'
import {
  EXAMPLE_DOMAIN,
  FIREWALL,
  installCommands,
  isDomain,
  LOGS,
  nginxCommands,
  NODE_BLOCK,
  PACKAGES,
  SERVICE,
  testCommand,
  updateCommands
} from '@renderer/utils/rpcNode'
import { CodeBlock, GoTo, Intro, Section, Step, Steps, Text } from './shared'

export function RpcTutorial(): JSX.Element {
  const { t, i18n } = useTranslation()
  const latest = useLatestBlock()
  const release = useLatestRelease()
  const [typed, setTyped] = useState('')
  const value = typed.trim().toLowerCase()
  const valid = isDomain(value)
  const domain = valid ? value : EXAMPLE_DOMAIN

  return (
    <ScreenPage pageTitle={t('tutorials.list.rpc.title')} showBack>
      <div className="max-w-[820px] flex flex-col gap-4">
        <Intro title={t('tutorials.rpc.introTitle')}>
          <Text>{t('tutorials.rpc.introText')}</Text>
          <Text>{t('tutorials.rpc.introWhy')}</Text>
        </Intro>

        <Section title={t('tutorials.rpc.needTitle')}>
          <ul className="list-disc pl-5 flex flex-col gap-1 text-gray-300 text-sm">
            <li>{t('tutorials.rpc.needServer')}</li>
            <li>{t('tutorials.rpc.needDomain')}</li>
            <li>{t('tutorials.rpc.needSeparate')}</li>
          </ul>
          <Text>{t('tutorials.rpc.domainLabel')}</Text>
          <input
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder={EXAMPLE_DOMAIN}
            spellCheck={false}
            className="h-11 px-3 rounded-xl bg-card-2 border border-border text-white outline-none focus:border-accent/50"
          />
          {value && !valid && (
            <p className="text-red-300 text-xs">{t('tutorials.rpc.invalidDomain')}</p>
          )}
        </Section>

        <Steps>
          <Step index={1} title={t('tutorials.rpc.prepareTitle')}>
            <Text>{t('tutorials.rpc.prepareText')}</Text>
            <CodeBlock code={PACKAGES} />
            <Text>{t('tutorials.rpc.firewallText')}</Text>
            <CodeBlock code={FIREWALL} />
          </Step>
          <Step index={2} title={t('tutorials.rpc.installTitle')}>
            <Text>{t('tutorials.rpc.installText')}</Text>
            <CodeBlock code={installCommands(release?.tag)} />
          </Step>
          <Step index={3} title={t('tutorials.rpc.serviceTitle')}>
            <Text>{t('tutorials.rpc.serviceText')}</Text>
            <CodeBlock code={SERVICE} />
          </Step>
          <Step index={4} title={t('tutorials.rpc.syncTitle')}>
            <Text>{t('tutorials.rpc.syncText')}</Text>
            <CodeBlock code={LOGS} />
            <Text>{t('tutorials.rpc.syncCheck')}</Text>
            <CodeBlock code={NODE_BLOCK} />
            {latest !== undefined && (
              <p className="text-white text-sm">
                {t('mining.currentBlock', {
                  block: Intl.NumberFormat(i18n.language).format(latest)
                })}
              </p>
            )}
          </Step>
          <Step index={5} title={t('tutorials.rpc.proxyTitle')}>
            <Text>{t('tutorials.rpc.proxyText')}</Text>
            <CodeBlock code={nginxCommands(domain)} />
          </Step>
          <Step index={6} title={t('tutorials.rpc.testTitle')}>
            <Text>{t('tutorials.rpc.testText')}</Text>
            <CodeBlock code={testCommand(domain)} />
          </Step>
          <Step index={7} title={t('tutorials.rpc.useTitle')}>
            <Text>{t('tutorials.rpc.useText', { url: `https://${domain}` })}</Text>
            <div className="flex flex-wrap gap-3">
              <GoTo path="/settings" label={t('menu.settings')} />
              <GoTo path="/tutorials/connect-app" label={t('tutorials.list.connectApp.title')} />
            </div>
          </Step>
        </Steps>

        <Section title={t('tutorials.rpc.careTitle')}>
          <ul className="list-disc pl-5 flex flex-col gap-1 text-gray-300 text-sm">
            <li>{t('tutorials.rpc.carePort')}</li>
            <li>{t('tutorials.rpc.careKeys')}</li>
            <li>{t('tutorials.rpc.careDisk')}</li>
          </ul>
          <Text>{t('tutorials.rpc.careUpdate')}</Text>
          <CodeBlock code={updateCommands(release?.tag)} />
        </Section>
      </div>
    </ScreenPage>
  )
}

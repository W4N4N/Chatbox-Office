import NiceModal, { useModal } from '@ebay/nice-modal-react'
import { Button, Checkbox, Divider, Flex, Group, Stack, Switch, Text, TextInput, Textarea } from '@mantine/core'
import { v4 as uuidv4 } from 'uuid'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DocumentPlan } from 'src/shared/types'
import { Modal } from '@/components/Overlay'
import { confirmPlanningJob, updatePlanningJob } from '@/packages/document-generation'
import { useDocumentJobStore } from '@/stores/documentJobStore'
import * as toastActions from '@/stores/toastActions'

const DocumentGenerationPlan = NiceModal.create(({ jobId }: { jobId: string }) => {
  const modal = useModal()
  const { t } = useTranslation()
  const job = useDocumentJobStore((state) => state.jobs[jobId])

  const [localPlan, setLocalPlan] = useState<DocumentPlan | null>(null)
  const [wordImageConfirmed, setWordImageConfirmed] = useState(false)

  useEffect(() => {
    if (job?.plan) {
      setLocalPlan(job.plan)
    }
  }, [job?.plan])

  const requireWordConfirmation = useMemo(
    () =>
      Boolean(
        job?.type === 'word' &&
          localPlan?.includeImages &&
          localPlan?.requestImageGenerationConfirmation
      ),
    [job?.type, localPlan?.includeImages, localPlan?.requestImageGenerationConfirmation]
  )

  const handleSavePlan = () => {
    if (!job || !localPlan) {
      return
    }
    updatePlanningJob(job.id, localPlan)
    toastActions.add(t('Plan updated'))
  }

  const handleConfirm = () => {
    if (!job || !localPlan) {
      return
    }

    try {
      updatePlanningJob(job.id, localPlan)
      confirmPlanningJob(job.id, { wordImageConfirmed })
      toastActions.add(t('Plan confirmed. Generation will start in next step.'))
      modal.resolve(job.id)
      modal.hide()
    } catch (error) {
      toastActions.add((error as Error).message)
    }
  }

  if (!job || !localPlan) {
    return null
  }

  return (
    <Modal
      opened={modal.visible}
      onClose={() => {
        modal.resolve()
        modal.hide()
      }}
      centered
      size="lg"
      title={t('Document Plan')}
    >
      <Stack gap="sm">
        <Text size="sm" c="dimmed">
          {t('Review and edit the outline before generating the file.')}
        </Text>

        <TextInput
          label={t('Summary')}
          value={localPlan.summary}
          onChange={(event) => setLocalPlan({ ...localPlan, summary: event.currentTarget.value })}
        />

        <Group grow>
          <TextInput
            label={t('Language')}
            value={localPlan.language}
            onChange={(event) => setLocalPlan({ ...localPlan, language: event.currentTarget.value })}
          />
        </Group>

        <Group>
          <Switch
            checked={localPlan.includeImages}
            onChange={(event) => setLocalPlan({ ...localPlan, includeImages: event.currentTarget.checked })}
            label={t('Include images')}
          />
          <Switch
            checked={localPlan.requireCitations}
            onChange={(event) => setLocalPlan({ ...localPlan, requireCitations: event.currentTarget.checked })}
            label={t('Require citations')}
          />
        </Group>

        <Divider label={t('Outline')} labelPosition="left" />
        <Stack gap="xs">
          {localPlan.sections.map((section, index) => (
            <Stack key={section.id} gap="xs" className="rounded-md border border-solid border-chatbox-border-primary p-sm">
              <Flex align="center" justify="space-between" gap="sm">
                <Text fw={600} size="sm">
                  {t('Section')} {index + 1}
                </Text>
                <Button
                  variant="subtle"
                  color="red"
                  size="compact-xs"
                  onClick={() =>
                    setLocalPlan({
                      ...localPlan,
                      sections: localPlan.sections.filter((item) => item.id !== section.id),
                    })
                  }
                >
                  {t('Remove')}
                </Button>
              </Flex>

              <TextInput
                label={t('Title')}
                value={section.title}
                onChange={(event) =>
                  setLocalPlan({
                    ...localPlan,
                    sections: localPlan.sections.map((item) =>
                      item.id === section.id ? { ...item, title: event.currentTarget.value } : item
                    ),
                  })
                }
              />

              <Textarea
                autosize
                minRows={2}
                label={t('Objective')}
                value={section.objective}
                onChange={(event) =>
                  setLocalPlan({
                    ...localPlan,
                    sections: localPlan.sections.map((item) =>
                      item.id === section.id ? { ...item, objective: event.currentTarget.value } : item
                    ),
                  })
                }
              />

              <Textarea
                autosize
                minRows={2}
                label={t('Bullets (one per line)')}
                value={section.bullets.join('\n')}
                onChange={(event) =>
                  setLocalPlan({
                    ...localPlan,
                    sections: localPlan.sections.map((item) =>
                      item.id === section.id
                        ? {
                            ...item,
                            bullets: event.currentTarget.value
                              .split('\n')
                              .map((bullet) => bullet.trim())
                              .filter(Boolean),
                          }
                        : item
                    ),
                  })
                }
              />
            </Stack>
          ))}
        </Stack>

        <Button
          variant="light"
          onClick={() =>
            setLocalPlan({
              ...localPlan,
              sections: [
                ...localPlan.sections,
                {
                  id: uuidv4(),
                  title: t('New section'),
                  objective: '',
                  bullets: [],
                },
              ],
            })
          }
        >
          {t('Add Section')}
        </Button>

        {requireWordConfirmation && (
          <Checkbox
            checked={wordImageConfirmed}
            onChange={(event) => setWordImageConfirmed(event.currentTarget.checked)}
            label={t('I confirm AI image generation for this Word file.')}
          />
        )}
      </Stack>

      <Flex gap="sm" mt="md" justify="flex-end">
        <Button variant="light" color="chatbox-gray" onClick={() => modal.hide()}>
          {t('cancel')}
        </Button>
        <Button variant="light" onClick={handleSavePlan}>
          {t('Save Plan')}
        </Button>
        <Button onClick={handleConfirm} disabled={requireWordConfirmation && !wordImageConfirmed}>
          {t('Confirm Plan')}
        </Button>
      </Flex>
    </Modal>
  )
})

export default DocumentGenerationPlan

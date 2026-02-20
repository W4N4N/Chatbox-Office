import NiceModal from '@ebay/nice-modal-react'
import { ActionIcon, Badge, Flex, Group, Paper, Stack, Text, Tooltip } from '@mantine/core'
import { IconClockHour4, IconRefresh, IconX } from '@tabler/icons-react'
import { useMemo } from 'react'
import type { DocumentJob, DocumentJobStatus } from 'src/shared/types'
import { useDocumentJobStore } from '@/stores/documentJobStore'

function getStatusColor(status: DocumentJobStatus) {
  switch (status) {
    case 'ready':
      return 'green'
    case 'failed':
      return 'red'
    case 'canceled':
      return 'gray'
    case 'generating':
      return 'blue'
    case 'awaiting_confirmation':
      return 'orange'
    case 'planning':
      return 'yellow'
    case 'queued':
      return 'indigo'
    default:
      return 'gray'
  }
}

function getStatusLabel(status: DocumentJobStatus) {
  switch (status) {
    case 'awaiting_confirmation':
      return 'Awaiting confirmation'
    default:
      return status.charAt(0).toUpperCase() + status.slice(1)
  }
}

function canCancel(status: DocumentJobStatus) {
  return status === 'queued' || status === 'planning' || status === 'awaiting_confirmation' || status === 'generating'
}

function JobRow({
  job,
  onCancel,
  onRemove,
}: {
  job: DocumentJob
  onCancel: (jobId: string) => void
  onRemove: (jobId: string) => void
}) {
  return (
    <Paper withBorder p="xs" radius="md" bg="chatbox-background-secondary">
      <Flex justify="space-between" align="center" gap="sm">
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Group gap="xs">
            <Text size="xs" fw={600} className="uppercase">
              {job.type}
            </Text>
            <Badge size="xs" color={getStatusColor(job.status)} variant="light">
              {getStatusLabel(job.status)}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed" truncate>
            {job.plan?.summary || job.latestUserPrompt || 'No summary yet'}
          </Text>
          {job.error?.message && (
            <Text size="xs" c="red">
              {job.error.message}
            </Text>
          )}
        </Stack>

        <Group gap={4}>
          {job.status === 'planning' || job.status === 'awaiting_confirmation' ? (
            <Tooltip label="Open plan" withArrow>
              <ActionIcon
                size="sm"
                variant="subtle"
                onClick={() => void NiceModal.show('document-generation-plan', { jobId: job.id })}
              >
                <IconRefresh size={14} />
              </ActionIcon>
            </Tooltip>
          ) : null}

          {canCancel(job.status) ? (
            <Tooltip label="Cancel" withArrow>
              <ActionIcon size="sm" color="gray" variant="subtle" onClick={() => onCancel(job.id)}>
                <IconClockHour4 size={14} />
              </ActionIcon>
            </Tooltip>
          ) : (
            <Tooltip label="Dismiss" withArrow>
              <ActionIcon size="sm" color="gray" variant="subtle" onClick={() => onRemove(job.id)}>
                <IconX size={14} />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      </Flex>
    </Paper>
  )
}

export default function DocumentJobTracker({ sessionId }: { sessionId?: string }) {
  const jobs = useDocumentJobStore((state) => state.jobs)
  const cancelJob = useDocumentJobStore((state) => state.cancelJob)
  const removeJob = useDocumentJobStore((state) => state.removeJob)

  const sessionJobs = useMemo(() => {
    if (!sessionId) {
      return []
    }
    return Object.values(jobs)
      .filter((job) => job.sessionId === sessionId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 5)
  }, [jobs, sessionId])

  if (!sessionJobs.length) {
    return null
  }

  return (
    <Stack px="sm" pb="xs" gap="xs">
      <Text size="xs" c="dimmed">
        Document Jobs
      </Text>
      {sessionJobs.map((job) => (
        <JobRow key={job.id} job={job} onCancel={cancelJob} onRemove={removeJob} />
      ))}
    </Stack>
  )
}

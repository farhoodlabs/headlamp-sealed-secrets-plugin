import type { Meta, StoryObj } from '@storybook/react-vite';
import { SyncStatusLabel } from './SyncStatusLabel';

const meta = {
  component: SyncStatusLabel,
  args: { status: 'Synced' },
  argTypes: { status: { control: 'select', options: ['Pending', 'Synced', 'Not Synced'] } },
} satisfies Meta<typeof SyncStatusLabel>;

export default meta;
export const Status: StoryObj<typeof meta> = {};

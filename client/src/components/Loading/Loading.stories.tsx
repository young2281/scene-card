import type { Meta, StoryObj } from '@storybook/react-vite';
import Loading from './Loading';

// 스토리 파일: 컴포넌트 하나를 앱 없이 따로 띄워 보는 곳. npm run storybook → 왼쪽 목록 "공용/Loading"
const meta = {
  title: '공용/Loading', // 왼쪽 목록에 보이는 이름 (폴더/이름)
  component: Loading,
  args: { label: '불러오는 중…' }, // 모든 스토리의 기본 props
} satisfies Meta<typeof Loading>;

export default meta;
type Story = StoryObj<typeof meta>;

// 스토리 하나 = 상태 하나. args만 바꿔서 variant별 모습을 본다
export const Page: Story = { args: { variant: 'page' } };
export const Inline: Story = { args: { variant: 'inline', label: '저장 중…' } };
export const Pill: Story = { args: { variant: 'pill', label: '처리 중…' } };

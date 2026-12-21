export function completionSaveNotice(zh: boolean) {
  return zh
    ? '已保留本次对话，但未能确认完课进度。请稍后到课程列表查看，无需重复发送回答。'
    : 'Your conversation is still here. Check your lesson progress later. You don’t need to resend your answer.';
}

type CommitResult = { status: number; error: { code: string } | null };

// Only the idempotent completion RPC may be replayed. Never repeat the tutor
// turn or fall back to separate writes after a lost commit response.
export async function commitWithRetry<T extends CommitResult>(
  commit: () => PromiseLike<T>
): Promise<T> {
  const result = await commit();
  if (
    result.error &&
    (result.status === 0 ||
      result.status === 408 ||
      result.status >= 500 ||
      ['40001', '40P01', '55P03'].includes(result.error.code))
  )
    return await commit();
  return result;
}

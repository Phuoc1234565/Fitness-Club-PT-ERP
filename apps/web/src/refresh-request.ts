export async function requestRefresh() {
  const response = await fetch('/api/v1/auth/refresh', {
    method: 'POST', credentials: 'same-origin', keepalive: true,
    headers: { 'Content-Type': 'application/json' }, body: '{}',
  });
  if (response.status === 401) return '';
  if (!response.ok) throw new Error('Không kết nối được máy chủ.');
  const { accessToken } = await response.json();
  if (typeof accessToken !== 'string' || !accessToken) throw new Error('Phản hồi phiên chưa hợp lệ.');
  return accessToken;
}

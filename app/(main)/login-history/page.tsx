'use client';

import { useEffect, useState, useCallback } from 'react';
import { History, Loader2, RefreshCw } from 'lucide-react';

type AccessLog = { email: string | null; ip: string | null; user_agent: string | null; event: string; at: string };

function fmtDateTime(s: string) {
  const d = new Date(s);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** user-agent 문자열에서 대략적인 기기(OS·브라우저) 추출 */
function shortUA(ua: string | null) {
  if (!ua) return '-';
  const os = /Windows/.test(ua) ? 'Windows' : /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS/.test(ua) ? 'Mac' : /Linux/.test(ua) ? 'Linux' : '';
  const browser = /Edg(?:A|iOS)?\//.test(ua) ? 'Edge' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Safari/.test(ua) ? 'Safari' : '';
  return [os, browser].filter(Boolean).join(' · ') || '기타';
}

export default function LoginHistoryPage() {
  const [logs, setLogs] = useState<AccessLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(() => {
    return fetch('/api/admin/access-history')
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? '불러오기 실패');
        setLogs(data.logs);
      })
      .catch((e: unknown) => setError(e instanceof Error ? e.message : '불러오기 실패'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { void load(); }, [load]);

  function refresh() {
    setLoading(true);
    setError(null);
    return load();
  }

  return (
    <main className="w-full space-y-6">
      <div className="@container min-w-0 rounded-2xl border border-[#2A2A2A] bg-[#111] shadow-sm overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#2A2A2A] px-3 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-indigo-400" />
            <div>
              <h2 className="text-base font-semibold text-white">로그인 이력</h2>
              <p className="mt-0.5 text-xs text-gray-500">계정별 로그인·접속 기록 · IP · 기기</p>
            </div>
          </div>
          <button
            onClick={refresh} disabled={loading}
            className="flex min-h-11 items-center gap-1.5 rounded-lg border border-[#2A2A2A] bg-[#1A1A1A] px-3 py-1.5 text-xs text-gray-400 transition-colors hover:text-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />새로고침
          </button>
        </div>

        {error && (
          <div className="border-b border-rose-500/20 bg-rose-500/10 px-6 py-3 text-sm text-rose-300">{error}</div>
        )}

        {loading ? (
          <div className="flex items-center justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-indigo-400" /></div>
        ) : (
          <table aria-label="로그인 이력" className="block w-full text-sm @4xl:table">
            <thead className="hidden @4xl:table-header-group">
              <tr className="border-b border-[#2A2A2A] bg-[#0D0D0D] text-xs text-gray-400">
                <th className="px-6 py-3 text-left font-medium">아이디</th>
                <th className="px-4 py-3 text-center font-medium">구분</th>
                <th className="px-4 py-3 text-left font-medium">접속 IP</th>
                <th className="px-4 py-3 text-left font-medium">기기</th>
                <th className="px-4 py-3 text-left font-medium">일시</th>
              </tr>
            </thead>
            <tbody className="block divide-y divide-[#1E1E1E] @4xl:table-row-group">
              {logs.map((log, i) => (
                <tr key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-2 gap-y-1.5 p-3 text-gray-200 @4xl:table-row @4xl:p-0">
                  <td className="break-all font-medium @4xl:px-6 @4xl:py-2.5">{log.email ?? '-'}</td>
                  <td className="whitespace-nowrap text-right @4xl:px-4 @4xl:py-2.5 @4xl:text-center">
                    <span className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${
                      log.event === 'login'
                        ? 'border-indigo-500/30 bg-indigo-500/10 text-indigo-300'
                        : 'border-gray-500/30 bg-gray-500/10 text-gray-400'
                    }`}>
                      {log.event === 'login' ? '로그인' : '접속'}
                    </span>
                  </td>
                  <td className="col-span-2 break-all font-mono text-xs text-gray-400 @4xl:px-4 @4xl:py-2.5"><span className="mr-2 font-sans text-xs @4xl:hidden">접속 IP</span>{log.ip ?? '-'}</td>
                  <td className="col-span-2 text-gray-400 @4xl:px-4 @4xl:py-2.5"><span className="mr-2 font-sans text-xs @4xl:hidden">기기</span>{shortUA(log.user_agent)}</td>
                  <td className="col-span-2 text-gray-400 @4xl:px-4 @4xl:py-2.5"><span className="mr-2 font-sans text-xs @4xl:hidden">일시</span>{fmtDateTime(log.at)}</td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr className="block @4xl:table-row"><td colSpan={5} className="block @4xl:table-cell px-6 py-10 text-center text-sm text-gray-500">기록이 없습니다.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}

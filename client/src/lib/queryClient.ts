import { QueryClient, QueryFunction } from "@tanstack/react-query";

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = await res.text();
    let errorData;
    let errorMessage;
    
    try {
      errorData = JSON.parse(text);
      errorMessage = errorData.error || errorData.message || text;
      
      // 특별 케이스: 새 사용자 추가 정보 필요 케이스는 특별히 처리
      if (res.status === 400 && errorData.error === 'new_user_additional_info_required') {
        const error: any = new Error(errorData.message || '새 사용자는 추가 정보가 필요합니다');
        error.response = { status: res.status, data: errorData };
        throw error;
      }
    } catch (e) {
      // JSON 파싱 실패 시 원문 텍스트 사용
      errorMessage = text || res.statusText;
      errorData = { error: errorMessage };
    }
    
    // 표준 에러 객체에 response 속성을 추가하여 상세 정보 포함
    const error: any = new Error(`${res.status}: ${errorMessage}`);
    error.response = { status: res.status, data: errorData };
    throw error;
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  console.log(`Making ${method} request to ${url}`, data);

  const res = await fetch(url, {
    method,
    headers: {
      "Content-Type": "application/json",
      "Accept": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  console.log(`Response status:`, res.status);
  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    console.log('Making query request:', queryKey[0]);

    const res = await fetch(queryKey[0] as string, {
      credentials: "include",
      headers: {
        "Accept": "application/json"
      }
    });

    console.log('Query response status:', res.status);

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      console.log('Returning null for 401 response as configured');
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: Infinity,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
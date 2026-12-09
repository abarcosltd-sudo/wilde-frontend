import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/services/api.service';
import { useAuthStore } from '@/store/slices/authStore';
import { apiErrorMessage } from '@/utils/apiError';
import { ApiResponse, WorkType } from '@/types';
import { AiMode } from '../promptTopics';

export interface PromptRecord {
  id: string;
  workType: WorkType;
  /** Absent on records from before The Spark. */
  mode?: AiMode;
  topic: string;
  prompt: string;
  output: string;
  createdAt: string;
}

/**
 * A generation is a full model round-trip, which the shared 15s client default
 * cuts off well before the server gives up (especially on a cold start).
 */
const GENERATE_TIMEOUT_MS = 60_000;

/**
 * Generation and history both run through the backend: the model call needs an
 * API key that must never reach the browser, and the Prompts document is
 * written server-side so the saved record can't drift from what was returned.
 *
 * History is read from the API rather than Firestore for the same reason the
 * old direct query failed — the Prompts rule requires a `userId` match, which
 * a client-side list query can't prove.
 */
export interface AiRequest {
  mode: AiMode;
  topic: string;
  prompt: string;
  /** The Spark only. The server does not store it. */
  excerpt?: string;
}

export const useAiPrompts = (workType: WorkType) => {
  const { user } = useAuthStore();
  const queryClient = useQueryClient();
  // Kept per tab, and kept when the sheet closes: the writer closes it to write.
  const [outputs, setOutputs] = useState<Partial<Record<AiMode, string>>>({});
  const [error, setError] = useState<string | null>(null);

  const historyKey = ['prompts', user?.uid, workType];

  const { data: history = [] } = useQuery({
    queryKey: historyKey,
    queryFn: async () => {
      const res = await api.get<ApiResponse<PromptRecord[]>>('/ai/prompts', {
        params: { workType, limit: 10 },
      });
      return res.data.data;
    },
    enabled: !!user,
  });

  const { mutate, isPending: isGenerating } = useMutation({
    mutationFn: async (request: AiRequest) => {
      const res = await api.post<ApiResponse<PromptRecord>>(
        '/ai/generate',
        { workType, ...request },
        { timeout: GENERATE_TIMEOUT_MS },
      );
      return res.data.data;
    },
    onMutate: () => setError(null),
    onSuccess: (record, { mode }) => {
      setOutputs(previous => ({ ...previous, [mode]: record.output }));
      queryClient.invalidateQueries({ queryKey: historyKey });
    },
    onError: (err) => setError(apiErrorMessage(err, 'Something went wrong generating that. Try again.')),
  });

  const clearError = () => setError(null);

  return { generate: mutate, outputs, error, clearError, history, isGenerating };
};

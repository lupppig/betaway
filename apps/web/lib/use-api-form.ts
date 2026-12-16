'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm, type DefaultValues, type FieldValues, type Path } from 'react-hook-form';
import type { z } from 'zod';
import { ApiError } from './api-client';

interface ApiFormOptions<Values extends FieldValues> {
  /** The same contract schema that the API validates with. */
  schema: z.ZodType<Values, Values>;
  defaultValues: DefaultValues<Values>;
  onSubmit: (values: Values) => Promise<void>;
}

/**
 * Connects a form to an API call: validates with the shared schema, shows the server's
 * field errors beside their fields, and returns any other error for the form to show.
 */
export function useApiForm<Values extends FieldValues>({
  schema,
  defaultValues,
  onSubmit,
}: ApiFormOptions<Values>) {
  const [error, setError] = useState<ApiError | null>(null);
  const form = useForm<Values, unknown, Values>({
    resolver: zodResolver(schema),
    defaultValues,
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await onSubmit(values);
    } catch (caught) {
      const apiError = caught instanceof ApiError ? caught : new ApiError();
      const fields = Object.entries(apiError.fields).filter(([name]) => name in values);
      fields.forEach(([name, message], index) =>
        form.setError(name as Path<Values>, { message }, { shouldFocus: index === 0 }),
      );
      if (fields.length === 0) setError(apiError);
    }
  });

  const { isSubmitting } = form.formState;

  return {
    register: form.register,
    fieldError: (name: Path<Values>) => form.getFieldState(name, form.formState).error?.message,
    isSubmitting,
    error,
    submit: (event: React.SubmitEvent<HTMLFormElement>) => void submit(event),
  };
}

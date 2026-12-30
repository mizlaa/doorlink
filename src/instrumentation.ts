import type { Instrumentation } from 'next'
import { serverErrorLine } from '@/lib/server-log'

/** Next calls this for every error a page, action or route lets through. */
export const onRequestError: Instrumentation.onRequestError = (error, request, context) => {
  console.error(JSON.stringify(serverErrorLine(error, request, context)))
}

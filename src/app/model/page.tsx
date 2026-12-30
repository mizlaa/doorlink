import { redirect } from 'next/navigation'

// A model lives at /model/<id>; this is where to look one up.
export default function ModelIndex() {
  redirect('/find')
}

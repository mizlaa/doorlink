'use client'

import { useActionState, useState } from 'react'
import { AssetType } from '@prisma/client'
import { Field, Input, Select } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { AU_STATES } from '@/lib/australia'
import { keepValuesOnSubmit } from '@/lib/keep-form-values'
import { ASSET_TYPE_LABELS } from '@/lib/labels'
import {
  createAssetAction,
  createClientAction,
  createSiteAction,
  startInspectionAction,
  type InspectionActionState,
} from '../actions'

const EMPTY: InspectionActionState = {}

function ErrorLine({ state }: { state: InspectionActionState }) {
  if (!state.error) return null
  return (
    <p className="rounded border border-bad/30 bg-bad/5 px-3 py-2 text-sm text-bad" role="alert">
      {state.error}
    </p>
  )
}

/**
 * Sent with every form here, so pressing twice makes one record. On success
 * the action itself moves to the next step, with the new record's id in the
 * address: the back button walks back through the steps and a half-made
 * selection survives a refresh.
 */
function SubmissionKey({ value }: { value: string }) {
  const [key] = useState(value)
  return <input type="hidden" name="submissionKey" value={key} />
}

export function NewClientForm({ submissionKey }: { submissionKey: string }) {
  const [state, action, pending] = useActionState(createClientAction, EMPTY)

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="grid gap-4">
      <SubmissionKey value={submissionKey} />
      <ErrorLine state={state} />
      <Field label="Customer name" htmlFor="name">
        <Input id="name" name="name" required autoComplete="organization" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Contact name" htmlFor="contactName" hint="Optional">
          <Input id="contactName" name="contactName" autoComplete="name" />
        </Field>
        <Field label="Phone" htmlFor="phone" hint="Optional">
          <Input id="phone" name="phone" type="tel" autoComplete="tel" />
        </Field>
      </div>
      <Field label="Email" htmlFor="email" hint="Optional">
        <Input id="email" name="email" type="email" autoComplete="email" />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Add customer'}
      </Button>
    </form>
  )
}

export function NewSiteForm({ clientId, submissionKey }: { clientId: string; submissionKey: string }) {
  const [state, action, pending] = useActionState(createSiteAction, EMPTY)

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="grid gap-4">
      <SubmissionKey value={submissionKey} />
      <input type="hidden" name="clientId" value={clientId} />
      <ErrorLine state={state} />
      <Field label="Site name" htmlFor="siteName" hint="What the site is called on the run sheet">
        <Input id="siteName" name="name" required />
      </Field>
      <Field label="Address" htmlFor="addressLine" hint="Optional">
        <Input id="addressLine" name="addressLine" autoComplete="street-address" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Suburb" htmlFor="suburb" hint="Optional">
          <Input id="suburb" name="suburb" />
        </Field>
        <Field label="State" htmlFor="state" hint="Optional">
          <Select id="state" name="state" defaultValue="">
            <option value="">Choose</option>
            {AU_STATES.map((state) => (
              <option key={state} value={state}>
                {state}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Postcode" htmlFor="postcode" hint="Optional">
          <Input id="postcode" name="postcode" inputMode="numeric" maxLength={4} pattern="[0-9]{4}" title="Four digits, like 3220" />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Add site'}
      </Button>
    </form>
  )
}

export function NewAssetForm({ siteId, submissionKey }: { siteId: string; submissionKey: string }) {
  const [state, action, pending] = useActionState(createAssetAction, EMPTY)

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="grid gap-4">
      <SubmissionKey value={submissionKey} />
      <input type="hidden" name="siteId" value={siteId} />
      <ErrorLine state={state} />
      <Field label="Asset name" htmlFor="assetName" hint="How the site refers to it — “Main roller shutter”">
        <Input id="assetName" name="name" required />
      </Field>
      <Field
        label="Equipment type"
        htmlFor="assetType"
        hint="This decides which questions the inspection asks."
      >
        <Select id="assetType" name="assetType" required defaultValue="">
          <option value="" disabled>
            Choose…
          </option>
          {Object.values(AssetType).map((type) => (
            <option key={type} value={type}>
              {ASSET_TYPE_LABELS[type]}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Location on site" htmlFor="location" hint="Optional">
        <Input id="location" name="location" placeholder="Loading dock, rear entrance…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Manufacturer" htmlFor="manufacturerName" hint="Optional">
          <Input id="manufacturerName" name="manufacturerName" />
        </Field>
        <Field label="Model" htmlFor="modelName" hint="Optional">
          <Input id="modelName" name="modelName" />
        </Field>
        <Field label="Serial number" htmlFor="serialNumber" hint="Leave blank if there is no legible plate">
          <Input id="serialNumber" name="serialNumber" />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? 'Saving…' : 'Add asset'}
      </Button>
    </form>
  )
}

export function StartInspectionForm({
  assetId,
  templates,
  technicianName,
  submissionKey,
}: {
  assetId: string
  templates: { id: string; name: string; description: string | null }[]
  technicianName: string
  submissionKey: string
}) {
  const [state, action, pending] = useActionState(startInspectionAction, EMPTY)

  if (templates.length === 0) {
    return (
      <div className="rounded border border-caution/30 bg-caution-tint px-4 py-3 text-sm text-graphite-soft">
        There’s no checklist for this type of equipment yet. Contact Doorlink support and ask for one.
      </div>
    )
  }

  return (
    <form onSubmit={keepValuesOnSubmit(action)} className="grid gap-4">
      <SubmissionKey value={submissionKey} />
      <input type="hidden" name="assetId" value={assetId} />
      <ErrorLine state={state} />

      <Field label="Inspection type" htmlFor="templateId" hint="Decides which questions are asked.">
        <Select id="templateId" name="templateId" required defaultValue={templates[0]?.id}>
          {templates.map((template) => (
            <option key={template.id} value={template.id}>
              {template.name}
            </option>
          ))}
        </Select>
      </Field>

      <Field
        label="What to call this inspection"
        htmlFor="inspectionType"
        hint="Printed on the report — “Preventative maintenance”, “6-monthly service”."
      >
        <Input id="inspectionType" name="inspectionType" required defaultValue="Preventative maintenance" />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Job number" htmlFor="jobNumber" hint="Optional">
          <Input id="jobNumber" name="jobNumber" />
        </Field>
        <Field
          label="Your licence or qualification"
          htmlFor="technicianLicence"
          hint="Recorded as you state it. Doorlink does not check it against any register."
        >
          <Input id="technicianLicence" name="technicianLicence" />
        </Field>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Site contact" htmlFor="siteContact" hint="Optional">
          <Input id="siteContact" name="siteContact" />
        </Field>
        <Field label="Contact phone" htmlFor="contactPhone" hint="Optional">
          <Input id="contactPhone" name="contactPhone" type="tel" />
        </Field>
      </div>

      <p className="text-micro text-zinc-deep">Carried out by {technicianName}.</p>

      <Button type="submit" disabled={pending}>
        {pending ? 'Starting…' : 'Start inspection'}
      </Button>
    </form>
  )
}

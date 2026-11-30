# @uniweb/api

> **Superseded by [`@uniweb/sdk`](https://www.npmjs.com/package/@uniweb/sdk), the Solution
> Development Kit.** Build a new foundation with the SDK, and move a foundation on this package to
> it. This package gets no new features; the rest of this page describes it as released.
>
> The SDK does what this package does, for the same Application Engine, mostly under the same names.
> Where they differ:
>
> | `@uniweb/api` | `@uniweb/sdk` |
> |---|---|
> | `useRecords`, answering `records` | `useEntities`, answering `entities` |
> | `ApiError`, its reason in `error.extensions.reason` | `UniwebError`, its reason in `error.reason` |
> | `getClient().request(…)` | `request(…)` |
> | `probeSession`, `mailedLink` | `readSession`, `readMailedLink` |
> | the viewer, the account flattened into it: `viewer.username`, `viewer.handle`, `viewer.uuid`, `viewer.display_name`, `viewer.roles`, `viewer.adminApp` | the engine's answer as it sends it: `viewer.account.username`, `viewer.account.handle`, … ; the Admin link is `useSession().adminHref` |
> | `rolesInFull` | `elevated`, from `useElevation`, true also for a session asked for no confirmation; for one entry, `mayDo(entry, …)` |
> | `useStore`'s `checkout`, `checking` and `checkoutError` | `buy`, `working` and `actionError` |
> | `useAccess`' and `useNotifications`' `workError`; `useInvitations`' `answering` and `answerError` | `working` and `actionError` |
> | `useEntitlements`' `cancelSubscription` and `resumeSubscription` | `cancel` and `resume` |
> | `useEmailSignIn`'s `request` and `confirm` | `requestCode` and `confirmCode` |
> | `listChoices`' and `useChoices`' `nextCursor` | `next` |
> | `useSignIn`'s `canSignIn`, `useSignUp`'s `canSignUp` | `useSession().canSignIn` |
> | `useDefinition(schema)`, answering `definition` | `useDefinition({ schema })`, answering `model` and `sections` |
> | `useEntityWriter`'s `conflict` and `enabled`, and `getClient().enabled` | `writer.error?.kind === 'conflict'`, and `isBackendEnabled()` from `@uniweb/kit` |
> | an action's status `submitting`, `saving` or `success` | `working` or `done`, in every hook that acts |
> | `useMailedLink`'s reset `confirm({ new_password })`, and `dismiss()` | `confirm(password)`, and `forgetMailedLink()` with the page's own state |
> | `writeItems` ops naming an item by `item_id` | ops naming it by `item`; a create's `section` is its name, as before |
> | `useEntityWriter`'s `batch(ops)` | `write(ops)` |
> | a reset's `confirm({ new_password, code })` | `confirm(password, { code })` |
> | `useMailedLink` finishes a mailed sign-in link as the page loads | it waits for the person's click, `confirm()`, since whatever opens a link first, a mail scanner included, would spend it |
> | `COUPON_CAUSE`, and the reasons in `./wire` | `COUPON_REASON`, `ACCOUNT_REASON` and `STORE_REASON`, from the root |
> | the mock: `@uniweb/api/mock`, `uniweb-api-mock` | none: a foundation is tested against an engine, such as the Docker Developer Edition on your machine ([Testing a Web App Locally](https://github.com/uniweb/docs/blob/main/web-apps/testing-locally.md)) |
>
> A read states one of `loading`, `ready`, `absent`, `forbidden`, `none` or `error`, and an action
> one of `idle`, `working`, `done` or `error`. The SDK's
> [README](https://github.com/uniweb/sdk#readme) is its reference. A dependent list's choices, read under the item chosen in another
> field (`useChoices({ …, parent })`), are not in the SDK yet: a foundation that uses them stays on
> this package until they are.

The SDK for a site's **Application Engine**, which a Uniweb site turns on as its
`backend` service. Sign-in and the session, the site's members, the entries they create and
who may read them, forms and uploads, what the site sells them, and their inbox are React
hooks. Your foundation writes no routes, tokens or fetch code: the SDK holds the engine's API,
and the engine's address comes from the site's host.

You import it the way you import `@uniweb/kit`. It is bundled into your foundation,
tree-shaken, and **inert on a site that has no engine**: nothing throws, no request
leaves, and your components render the version of themselves that does not need one.

```bash
npm install @uniweb/api
```

## Does the site have the service?

Ask before you draw. This is a synchronous read of the site's own configuration, not
a probe — there is nothing to await.

```jsx
import { isBackendEnabled } from '@uniweb/kit'

if (!isBackendEnabled()) return <StaticVersion />
```

⛔ **And when the answer is no, draw nothing** — not a disabled button, and not an
explanation. A visitor has no stake in which services the site's operator set up, and
"sign-in is unavailable" reads like a breakage when it is simply a feature this site
does not have.

## The session

```jsx
import { useSession, useSignIn, SignedIn, SignedOut } from '@uniweb/api'

function Account() {
  const { viewer, signOut } = useSession()
  const { signIn, status, error } = useSignIn()

  return (
    <>
      <SignedIn>
        {viewer.handle} <button onClick={signOut}>Sign out</button>
      </SignedIn>
      <SignedOut>
        <button onClick={() => signIn({ username, password })}>Sign in</button>
        {error?.kind === 'unverified' && <span>Check your email to confirm your address.</span>}
        {error?.kind === 'auth' && <span>Wrong username or password.</span>}
      </SignedOut>
    </>
  )
}
```

`viewer` is flat — the signed-in account's fields as the engine sends them (`viewer.uuid`,
`viewer.username`, `viewer.handle`, and `viewer.email` and `viewer.display_name` when the
account has them; a field the engine doesn't send isn't there, so read before you prefill a form
from one). To greet someone, show `display_name`, then `handle`: `username` is an identifier, not
a name, and `viewer.roles`, a list of `{ role, scope_unit_id }`. ⭐ **Roles describe the session, and on a site a
session holds the account's roles as a reader's until it is elevated.** A site runs
your foundation's code with the signed-in member's session, so an administrator signed
in on it reads what their role reaches — the operator reads every member's content —
and changes nothing through the role until they confirm it is them (*Acting as an
administrator*, below). Their own content they edit, delete and share as always. An
ordinary member holds no role (`[]`). `viewer.workspace` — the site service's home org,
`{ handle: 'home', … }` — is the same for everyone. To decide whether to show a control
for a particular record, ask the record: `mayDo(entity, 'edit')` (*What the viewer may do*,
below) reads the backend's own answer.

**Signing up** — `useSignUp().signUp({ email, password })` answers
`{ status: 'verification_required', email }`, the same answer for an address already in
use. `username` is optional: without one, the account is named for its address. Ask for the
person's name here too, as `display_name`: it is what rosters show them by, and a refused one
(empty, or over 100 characters) is refused before any account is made. The
account cannot sign in until the address is confirmed from the email the backend sends —
its link lands on your site (below); until then `signIn` fails with
`error.kind === 'unverified'`, and `useSignIn().resendVerification({ username, password })`
mails the link again, with the same answer whatever happened. `canSignUp` (like
`canSignIn`) says only that the site has a backend, not that sign-up is open.

A sign-in can name the account by its username, its `@handle` or its address.

**A member's name** lives on their account, not in a type of yours: `viewer.display_name` for
the person signed in, and `brief.display_name` for each person a roster lists (a record's
holders, a team, who it is shared with). `useSession().setName('Ada Lovelace')` sets their own,
however they signed up (by password, emailed code, mailed link or provider), so it serves the
step after a sign-up that asked for none and a "my account" screen alike. It answers the name
as stored, trimmed, and the viewer carries it at once.

**What the page offers** — `useSignInOptions()` reads what the site's owner set. It is
read once per page and shared; `status` is `'absent'` with no backend. The answer comes as
the backend gives it, with no defaults: draw a way or a rule only when a field states it.

| field | means |
|---|---|
| `options.providers` | the providers whose sign-in will start, `[{ id: 'google' }, …]` |
| `options.signup` | `'open'`, or `'invite_only'`: only an invited address may make an account |
| `options.email` | whether the backend delivers mail |
| `options.email_sign_in` | whether the owner offers signing in by email at all |
| `options.password` | present only while password sign-in is offered: `{ min_length }`, the shortest password sign-up and reset take |
| `options.email_code` | present only while sign-in by an emailed code is offered: `{ length, lifetime_minutes }` |

**Signing in, or up, with an emailed code** — one door for new and returning members,
offered where `options.email_code` is present. `useEmailSignIn()` mails a code to the
address typed, and the code signs the member in — making the account, for an address with
none:

```jsx
const code = useEmailSignIn()
if (code.step === 'email') return <EmailForm onSubmit={(email) => code.request({ email })} />
if (code.challenge) return <SecondFactor onSubmit={code.completeChallenge} />
return <CodeForm sentTo={code.sent.email} onSubmit={code.confirm} onBack={code.restart} />
```

The backend answers alike for every address, so the page never learns whether an account
exists. `sent` says when the code stops working (`expiresAt`) and how long before another
may be asked for (`resendAfterSeconds`). The same mail carries a link to your site,
`?signin=`, which `useMailedLink` finishes on the member's click.

**Why a step was refused** — every refusal of an account's step names its reason in
`error.extensions.reason`, with the values a message needs beside it, and the words a
member reads are yours. `ACCOUNT_REASON` in `@uniweb/api/wire` lists them:

| reason | when | carries |
|---|---|---|
| `password_too_short` | sign-up and reset | `min_length` |
| `username_taken` | sign-up | `username` |
| `signup_by_invitation_only` | making an account, on a site by invitation | |
| `email_not_verified` | the right password, before the address is confirmed | |
| `email_already_verified_elsewhere` | confirming an address another account confirmed first | |
| `email_sign_in_off`, `password_sign_in_off`, `email_code_sign_in_off` | a way the owner has turned off | |
| `email_code_wrong` | a wrong code | `tries_left` |
| `email_code_exhausted`, `email_code_expired` | a code that can't be used: ask for a new one | |
| `email_link_invalid`, `reset_link_invalid` | a mailed link used, expired or never sent | |
| `email_code_throttled` | asking again too soon | `retry_after_seconds` |
| `two_factor_code_invalid` | a wrong second factor, with a reset or a code | |

**Signing in through a provider** — `signInWithProvider(id, { returnTo })` leaves for
the provider's sign-in, with `id` taken from `options.providers`. It is a navigation, so
call it from a button's handler and never render it as a link, which the site's router
could take for one of its own pages. It comes back to `returnTo`, by default the page the
viewer is on with its query kept, and `useSignIn().returned` says what it came back with:
`{ outcome: 'signed-in' }` (the session the page probes says who), `{ outcome: 'link',
provider }` (that address already has an account here, not linked to the provider: sign in
another way) or `{ outcome: 'error', reason }` (for example `signup_by_invitation_only`).
Its parameters leave the address bar. Outside React: `providerReturn()` and
`forgetProviderReturn()`.

**Back where the visitor was** — a page that sends someone to sign in ("Sign in to buy")
links to the sign-in page with `?next=<path>`, and once signed in that page goes to
`signInReturnPath()`, or its own default when it is `null`. ⛔ It is only ever a path on this
site: an address elsewhere is ignored, so a link cannot make your sign-in page send someone
away.

**Password reset** — `usePasswordReset().request({ email })` asks for one; the email's
link lands on your site, where `useMailedLink` finishes it. **Second factor** — when
`signIn` answers `{ ok: false, challenge: { kind: 'totp' } }`, finish with
`completeChallenge(code)`.

**The links the backend mails** — a sign-up's confirmation, a password reset, an
invitation sent to an address with no account here, an emailed code's sign-in: each is a
link to your site's root, a token in the query (`?verify=`, `?reset=`, `?offer=`,
`?signin=`), and the page it lands on finishes the step. `useMailedLink()` says which
step, and finishes it:

```jsx
import { useMailedLink } from '@uniweb/api'

// Wherever the site's root renders it — a header or a layout is on every page.
function FromYourEmail() {
  const { step, status, error, confirm } = useMailedLink()
  if (step === 'reset' && status !== 'done') {
    return <NewPassword onSave={(password) => confirm({ new_password: password })} error={error} />
  }
  if (step === 'verify' && status === 'done') return <p>Your address is confirmed. Sign in.</p>
  if (step === 'reset' && status === 'done') return <p>Your password is changed. Sign in.</p>
  if (step === 'offer' && status === 'idle') return <p>Sign in, or create an account, to take up your invitation.</p>
  if (step === 'signin' && status === 'idle') return <button onClick={() => confirm()}>Sign in</button>
  if (error?.kind === 'invalid' || error?.kind === 'absent') return <p>This link can no longer be used.</p>
  return null   // a claimed offer: what it holds is listed by useInvitations, below
}
```

- `verify` finishes by itself. `reset` waits for `confirm({ new_password, code? })` —
  `code` when the account has a second factor — and supplies the token; a password the
  backend's rule refuses is `error.extensions.reason === 'password_too_short'` (with
  `min_length`), and the same link works again. `offer` waits until someone is signed
  in — whatever their account's own address — and then claims by itself. `signin` waits
  for the member's click: `confirm()` signs them in, answering as `signIn` does.
  ⛔ Never confirm it on load — whatever opens a link first, a mail scanner's prefetch
  included, would spend it.
- An offer answers counts, `{ invitations, grants }` — invitations now waiting for this
  account's answer, and entities now shared with it — never names. Both `0` means it
  bound nothing. ⛔ A token unknown, revoked or already used is ONE answer,
  `error.kind === 'absent'`: say one sentence, naming no cause. It is not "no
  invitation": a member who confirmed the address the offer was sent to holds what it
  bound already, and its link then answers `absent`.
- Once the backend has judged the token, it leaves the address bar, so a reload asks
  nothing again; a link the backend could not be reached about (`kind: 'unavailable'`)
  stays, and works on a reload. However many components use the hook, the link is
  finished once. `dismiss()` forgets it unfinished.

**Invitations** — to join an organization on the site's backend. One sent to a member's
account waits at once (its email is a plain link to your site: they sign in); one sent to
an address with no account here waits once its `?offer=` link is claimed, or once someone
signs up with that address and confirms it. `useInvitations()` lists the ones waiting,
and answers them:

```jsx
import { useInvitations } from '@uniweb/api'

function Invitations() {
  const { status, invitations, accept, decline, answering } = useInvitations()
  if (status !== 'ready') return null
  return invitations.map((invitation) => (
    <p key={invitation.id}>
      {invitation.unit_name ?? 'An organization'} invited you.
      <button disabled={answering === invitation.id} onClick={() => accept(invitation.id)}>Join</button>
      <button disabled={answering === invitation.id} onClick={() => decline(invitation.id)}>Decline</button>
    </p>
  ))
}
```

- An invitation is `{ id, unit_uuid, unit_handle, unit_name, invited_by_account_id,
  created_at }`, as the backend lists it; `unit_handle` and `unit_name` may be `null`.
- `absent` — no backend, or nobody signed in. `ready` with `invitations: []` — none
  waiting.
- `accept(id)` and `decline(id)` answer one and reject as the backend does; `answering`
  is the id being answered, `answerError` the last refusal. After either the list reads
  again. After an accept, so does everything else the viewer has read, and the session
  is asked again.
- An invitation that no longer waits — answered in another tab, or withdrawn by its
  organization — is refused with `kind: 'rule'`, and the list reads again without it.
  Its `detail` says which, for people: branch on `kind`, never on the words. `absent`
  means the id is not this member's to answer.
- ⭐ Draw it wherever a signed-in member lands, not only after an `?offer=` link: an
  invitation sent to an account comes with no link to follow.

**Acting as an administrator** — an administrator on the site reads what their role
reaches; to change something through it — remove a member's post, grade a submission —
they confirm it is them, and for a while the session acts through the role.
`useElevation()` offers it:

```jsx
import { useElevation } from '@uniweb/api'

function AdminMode() {
  const { available, elevated, until, elevate, lower, error } = useElevation()
  if (!available) return null
  if (elevated) {
    return <p>Acting as administrator until {new Date(until).toLocaleTimeString()}. <button onClick={lower}>Stop</button></p>
  }
  return <ConfirmItsYou onSubmit={(password, code) => elevate({ password, code })} refused={error?.kind === 'auth'} />
}
```

- `available` — the account holds a role that does more than read. Offer it only then.
- `elevate({ password, code })` — the account's password again, and `code` when it has a
  second factor. Nothing tells you whether it has one, so offer the field to whoever
  might. A wrong password or code is `error.kind === 'auth'`, one answer for both.
- It lasts as long as the backend decides; `until` says when it ends. `elevated` turns
  false by itself then, and the session is asked again. Elevating again starts the time
  again; nothing extends it on its own. `lower()` ends it early.
- While it lasts, `viewer.roles` names the role, and every record and list read before is
  read again — `mayDo(entity, …)` is the record's answer for the session as it is now.
- `rolesInFull` — draw controls that act through a role from this: true while elevated,
  and always on a backend that asks for no elevation.
- `ways` — `{ password, emailCode }`: whether the password, and an emailed code, elevate
  this account (`null` where the backend did not say). An account made by an emailed code
  has no password: `requestCode()` mails a code to its own address, and
  `elevateWithCode({ code, twoFactorCode })` elevates with it, refused as a sign-in's code
  is (`email_code_wrong` with `tries_left`, and so on).
- An account with no password elevates through its provider:
  `elevateWithProvider('google')` goes to the provider's sign-in and back to this page.
  If the identity that comes back is not this account's, `error.extensions.reason` is
  `'oauth_step_up_not_linked'`.

Elevating does not open the Solution Owner Console — the Admin link does.

**The Admin link** — some of the site's members administer its engine, the operator
among them. For them, `adminHref` is the address that takes them to the Solution Owner
Console, the engine's own administration, already signed in; for everyone else it is `null`, so draw the link
only when it is set:

```jsx
const { adminHref } = useSession()

{adminHref && <a href={adminHref}>Admin</a>}
```

⛔ **Navigate to it — a link, or `location.assign(adminHref)` — never `fetch` it.** It
answers with a redirect carrying a one-time credential that no script on the site is
to hold. The link decides what to offer, not what is allowed: on the site, an
administrator's session acts through their role only while elevated, and administering
the backend happens at the other end of the link.

### What a sign-in and a sign-up report

On a site with tracking on, a sign-in reports an `engagement` named `sign_in`, including
on the way back from a provider, and a sign-up a `conversion` named `sign_up`. Your
foundation adds nothing and sends nothing else: neither carries an account's details. A
sign-up says someone asked, since the backend answers the same for an address already
taken. So don't report these again yourself.

## Reading

```jsx
import { useRecords, useEntity } from '@uniweb/api'

const { status, records, hasMore } = useRecords({ schema: '@/session', scope: 'mine' })
// records[i].brief — the entity's summary; records[i].uuid — its id
```

⭐ **`absent` and an empty `ready` are different answers.** `absent` means there is no
live source — no `backend` service, or nobody signed in — so render your site's own content.
`ready` with `records: []` means the service answered and there is nothing there.
Showing "nothing yet" for the first case tells a visitor their content is missing
when it is simply not being asked for.

**Whose records.** Everyone signed in on the site reads their own entities, what was
given to them (`via: 'grant'` — see *Access to an entry*), and what a role of theirs
reaches — the operator's reaches every member's; other members' are private unless the
site's service was set up to let members read each other's. `scope: 'mine'` lists only
the viewer's own.

A record is a summary: `record.brief` holds the fields of the Model's brief section, and
`record.created_at` and `record.updated_at` say when it was made and last changed (RFC 3339
instants, on every record). It carries no items — read the entity for those. `hasMore` is true when a page came back
full (`limit`, default 50); `matched` counts the records in this answer, not a total.
`all: true` reads the whole list in one request.

```jsx
const { status, entity } = useEntity({ schema: '@/lesson', uuid, via: course.uuid })
// entity.hydrated.items — the content: { id, section, section_id, data, … } each
// entity.hydrated.entity.brief — the summary
// mayDo(entity, 'edit') — whether this viewer may change it: below

const sessions = entity.hydrated.items.filter((item) => item.section === 'sessions')
```

`item.section` is the section's name, the word a write takes (`parent/child` for a nested
section). The package resolves it from the Model's definition, so a component never
handles a section id. `item.id` is what `useEntityWriter` takes to update, move or remove
the item.

Its `absent` covers both not-found and not-permitted, on purpose: render your paywall
or sign-in prompt on it and never say "deleted". An entity the page itself deleted
(`deleteEntity`) is `absent` from then on, without a request.

**Read again, an answer stays.** When the session elevates or lowers, a write changes an
entity or its Model, or `refresh()` asks, `useEntity`, `useRecords` and `useMayCreate` keep
the answer they had until the new one lands, so a screen gated on `loading` keeps its
state, and say so with `refreshing: true` meanwhile. Wait for it to turn false before you
act on what the backend holds now: a form that loads the latest version after a conflict
takes the new answer, not the one it had.

**Name your foundation's own types `@/lesson`**, as `meta.js` and `queries.yml` do. A built
foundation sends one in the scope in its name — `@acme/lesson` for a foundation named
`@acme/marketing`, the name `register` stored the type under — and under `uniweb dev` it is
sent as written, which is how your mock's seed names it. Name any other type in full: a
standard one, `@std/person`, or another foundation's. Outside a Uniweb build nothing knows
your foundation's scope, so `@/lesson` is refused before anything is sent (`kind: 'invalid'`).

**A read is in the visitor's language.** Each localized field comes back as one value: the
page's language, else the site's default, else any other language the site has — a string
for a text field, one document for a rich text (a `json` field with `format: richtext`, which
holds a document per language, `{ en: doc, fr: doc }`). A field held in none of the site's
languages is left out of the answer. An editor reads every language: see *Translated
fields*, below.

### A Model's definition — what a form is built from

```jsx
import { useDefinition } from '@uniweb/api'

const { status, definition } = useDefinition('@/cv')
const brief = definition?.sections.find((s) => s.brief)
// brief.fields → [{ key: 'title', kind: 'string', required: true, label: 'Title', max_length: 250 }, …]
```

Each field is its declaration as the backend stores it — `key`, `kind`, `required`,
`multi`, and what the schema declares: `label`, `description`, `localized`, `format`,
`max_length`, `min`, `max`, and `enum`. Each section is `{ name, path, kind, brief,
fields, rules }`, plus its `label` and `description`; `path` is the name a write takes,
`parent/child` for a nested section. Sections come in the order the schema declares them. ⭐
**These are the rules every write is checked against**, so a form that reads them checks
what the backend will. `readDefinition({ schema })` is the same outside React.

**In the page's language.** Labels and descriptions — the Model's, each section's, each
field's — come in the page's language when the schema translates them (its `i18n`), and as
the schema writes them otherwise. A page in another language reads its own.

### A field's choices

A field that picks from a list — in a data schema, `options:` naming the section of a lists
type that holds the choices, `options: '@/lists/countries'` — stores the uuid of the item
chosen (the definition calls it a field of kind `item_ref`). Its choices are that section's
items:

```jsx
import { useChoices } from '@uniweb/api'

const { items, hasMore } = useChoices({ schema: '@/cv', field: 'country', q, searchIn: 'label' })
// items[i].uuid — the value to store; items[i].data — the choice, in the site's language

// a dependent list: the provinces of the country chosen above
const provinces = useChoices(country ? { schema: '@/cv', field: 'province', parent: country } : null)
```

- **A page at a time** — `limit`, 50 by default and at most 1000; pass `nextCursor` back as
  `cursor`. ⚠️ A searched page can be short while more follow: `hasMore` is the end, never
  the page's length.
- **A search** — `q` anywhere in the choices' field `searchIn`, ignoring case; a
  localized field in the site's language.
- **One level at a time** — `parent` reads the items under one item: the next level of a
  list whose items nest (each says `has_children`), or a dependent field's choices under
  the item chosen in the field it depends on.
- **Whose lists** — the items of every entry of the lists type the viewer may read.
- **Read back**, the field answers `{ item, brief }`: the chosen item's uuid and its data.

`listChoices` is the same outside React, and `listSectionItems({ section })` reads a
section by its uuid.

### What the viewer may do

Offer an action only to the people it will succeed for — *New lesson* to the teachers,
*Grade* to whoever may change a submission — by asking, never by guessing from `roles`.

```jsx
import { mayDo, useMayCreate } from '@uniweb/api'

const { may } = useMayCreate({ schemas: ['@/lesson'] })
// may['@/lesson']: 'now' | 'once-elevated' | 'no' | null (a name no type bears)

mayDo(entity, 'edit')     // a single read's entity, or a row of a list: 'edit' | 'delete' | 'share'
```

| answer | draw |
|---|---|
| `'now'` | the control, and act |
| `'once-elevated'` | the control; on its click, confirm it is them first (`useElevation`, below), then act |
| `'no'` | nothing |
| `null` | not told: the control, and let the backend decide |

Each answer is the rule the action's own route applies, so the two cannot disagree; the
route still decides, so a refusal is still handled. Every entry and every list row carries
its answer, and they are read again by themselves when the session elevates, lowers, or its
elevation runs out. `delete` covers hiding an entry too. `useMayCreate` answers `absent`
with nobody signed in; `refresh()` reads again after a create is refused. Outside React:
`readMayCreate({ schemas })`.

## Writing

An entity's content is **items, each in a section** of its Model. A section that holds
one item (the brief) takes one `create` and is `update`d after that; a many-item section
takes as many as you add.

```jsx
import { useEntityWriter } from '@uniweb/api'

const programme = useEntityWriter({ schema: '@/track', uuid: track.uuid })

await programme.create({ title: 'Keynote' }, { section: 'sessions', position: 'last' })
await programme.update(item.id, { ...item.data, room: 'Hall A' })
await programme.move(item.id, { after: other.id })
await programme.remove(item.id)
await programme.batch([...])          // one transaction: all of them, or none
```

`item.id` is the `id` of an item on a read. Name a section as the Model does — the
package resolves it to what the backend's item route takes. A schema written with flat `fields:` has
one section, named `brief`: `create(data, { section: 'brief' })`.

- **Concurrency is handled.** Every write carries the version of the item the viewer
  last saw — from a read or from the previous write — and the response updates it. You
  never touch a token.
- **`section` is required on `create`.** An entity has several, and a rule declared on
  one — insert-only, say — does not reach an item that landed in another.
- **A successful write refreshes what it changed**, so a list you are showing reflects
  it without a manual reload.
- ⛔ **A conflict is reported, never retried.** `writer.conflict` is set when someone
  else changed the item first. A retry would *succeed*, by overwriting a change nobody
  looked at — so what happens next is your application's decision, and usually it is
  to tell the person.
- A write the Model's rules refuse — an insert-only section, a second item of a one-item
  section under one parent — is an error of `kind: 'rule'`, not a conflict: nobody else is
  involved, and the same write fails the same way again. A one-item section under a list
  holds one item for each of the list's: one thesis per degree.

⚠️ `update` replaces the item's data whole. Spread what you are not editing. A translated
field is saved one language at a time — *Translated fields*, below.

To create an entity, name each item's section:

```js
import { createEntity } from '@uniweb/api/client'

await createEntity({ schema: '@/course', items: [{ section: 'course', data: { title: 'Intro' } }] })
```

**An entry and its nested items in one create.** Give an item a `uuid` — `uuidv7()` mints
one — and a later item of the same create names it as its `parent`: a uuid names an item by
its uuid, a number by its id. Items are created in the order given, so a parent comes first.

```js
import { createEntity, uuidv7 } from '@uniweb/api/client'

const degree = uuidv7()
await createEntity({
  schema: '@/cv',
  items: [
    { section: 'identity', data: { name: 'Ada' } },
    { section: 'degrees', uuid: degree, data: { title: 'PhD' } },
    { section: 'degrees/thesis', parent: degree, data: { topic: 'Engines' } },
  ],
})
```

The uuids serve that one write: the answer is the entry, and no read carries an item's uuid
— a read names items by `id`, and an item's `parent_item_id` holds the hierarchy. A writer's
`create` takes `uuid` and `parent` the same way, so a `batch` can add an item and the items
under it at once.

**Sent twice, made once.** A person clicks *Add* twice, or a create's answer never comes back
and they try again. Each call makes an entry, unless the create names the new entry's own
`uuid`: make it once, when the person starts adding the entry, and pass it to every create of
it. The entry takes that uuid, and sending the create again answers with the entry the first one
made, in the same row.

```jsx
import { createEntity, uuidv7 } from '@uniweb/api'

const [uuid] = useState(uuidv7)   // once, for the entry being added
const add = () => createEntity({ schema: '@/course', uuid, items: [{ section: 'course', data: { title } }] })
```

The backend refuses a second create of that uuid, and the package reads the entry back. A uuid
another entry holds (of another type, or one the viewer cannot read) is refused as taken. The
package never sends a create again by itself.

**Where it lands.** Everything a member creates lands at the root of the organization the
site's backend is founded with. A solution that uses units — a department, a program, a
course — lands an entity in one by naming it:

```jsx
import { useUnits, createEntity } from '@uniweb/api'

const { units } = useUnits()                       // the units the viewer is placed in
const course = units.find((u) => u.handle === 'intro-101')
await createEntity({ schema: '@/submission', unit: course.unit, items: [...] })
```

- A unit is `{ unit, id, handle?, name?, parent?, depth, primary }`: `unit` is the uuid a
  create names, `id` is what an entity's `unit_id` carries, `depth` is 1 at the root.
- A create may land in a unit the viewer is placed in, or — while their session is
  elevated — one where a role of theirs edits. Any other is `absent`, the same answer as
  a unit that does not exist.
- Landing changes where the entity is, not who may open it: that is still the
  organization's rules — what its units' members may read, and the roles it gives.

**A unit's staff.** A unit's administrator — a course's, a program's — appoints its staff from
your own screens, and archives the unit when its use ends. Every call answers only once their
session is elevated, and is `absent` before, the same as a unit that does not exist:

```jsx
import { useUnitStaff, useUnitEntryGrants } from '@uniweb/api'

const staff = useUnitStaff({ unit: course.unit })
staff.give({ account: ta.uuid, role: 'content_editor' })   // content_reader | content_editor | unit_admin
staff.archive()                                            // its content reads, and changes for no one

const grading = useUnitEntryGrants({ unit: course.unit, schema: '@/submission' })
grading.give({ to: { team: 'tas' }, permission: 'edit' })  // or { account }, or { members: true }
```

- A role, and an entry grant, reach the unit's entries — and the units below it — once their
  holder elevates; until then they read. `mayDo` on an entry says which.
- A `unit_admin` goes only to someone placed in the unit, with a second factor: otherwise
  `error.extensions.reason === 'not_an_org_member'`, or the title `Two-Factor Required`.
- In an archived unit a write is `kind: 'rule'`, `error.extensions.reason === 'unit_archived'`,
  and the unit leaves its members' `useUnits()`. `restore()` brings it back.
- Outside React: `listUnitRoles`, `giveUnitRole`, `takeUnitRole`, `listUnitEntryGrants`,
  `giveUnitEntryGrant`, `takeUnitEntryGrant`, `archiveUnit`, `restoreUnit`.

### Errors

Every failure is an `ApiError` with a `kind`: `auth` (sign in), `unverified`, `absent`,
`forbidden` (`error.extensions.op` names what was refused), `invalid`
(`error.extensions.field` names a field the Model refused), `conflict`, `rule`,
`rate-limited`, `unavailable`, `full`, `disabled`. Branch on `kind`; `detail` is prose.

A site's backend is sold at a grade, and two refusals say the site has outgrown it — the
site's state, never the visitor's mistake, and its owner's to change:

- `unavailable` with `error.extensions.reason === 'allowance_exhausted'`: the month's
  requests are spent, and nothing answers until it turns. ⛔ Don't retry before
  `error.retryAfter` seconds, which may be days; say the site is unavailable for now.
- `full` (`allowance_full`): the site's storage is full. A new entry, item or upload is
  refused, and reading, editing and deleting still work.

## A member's form for an entry

A member adds or edits an entry of a type through a form the type itself defines. The package makes
it as an `@std/form` definition, the same kind of definition an author's form is, so the foundation
draws it with the component it already draws every form with, and kit holds the values:

```jsx
import { useEntityForm } from '@uniweb/api'
import { useFormValues } from '@uniweb/kit'

const { status, form, save, errors } = useEntityForm({ schema: '@/course', uuid })   // no uuid: a new one
const { controls, values, setValue, missing } = useFormValues(form)

<MyForm controls={controls} values={values} onChange={setValue} errors={errors} />
<button disabled={status === 'saving'} onClick={() => save(values)}>…</button>
```

- **The form** is a fieldset per single section of the type, named by the section, and a control per
  field: `type` its kind, `label`, `description`, `required`, `enum` as `{ value, label }`, and the
  rules the backend checks (`max_length`, `min`, `max`, `pattern`, `format`). Editing an entry, each
  control starts from what is stored. A list section is written with `useEntityWriter`.
- **A translated field** is edited in the page's language, or `language`, and saved into that language
  alone, the others kept.
- **A `ref` control** is a choice: from a list, with `choose` what `useChoices` takes; or another entry,
  with `choose: { model }`, its value that entry's uuid.
- **A `file` control** may hold a `File`: saving uploads it, prepared as every upload is, and the entry
  stores the address it is served at. A `richtext` control's value is a document
  (`@uniweb/api/rich-text`).
- **`save(values)` checks the type's rules first.** A problem rejects the save and lands in `errors` by
  control path, `{ 'head.title': { rule: 'max_length', max_length: 20 } }`, for your foundation to word.
  Then it creates the entry, made once however often it is clicked, or writes its sections in one
  transaction. A refusal from the backend lands in `errors` the same way, under its field where the
  form can tell which, else under `''`. A later save writes the entry it created.

## Rich text a member writes

A rich-text field holds a document in the framework's stored vocabulary — the same a page's
content is read into — and the backend keeps every save to it. `@uniweb/api/rich-text` gives a
TipTap editor whose document model is that vocabulary, so what it makes is what is stored:

```jsx
import { useRichTextEditor, RichTextContent } from '@uniweb/api/rich-text'

function BodyEditor({ value, onChange, labels }) {
  const editor = useRichTextEditor({ value, onChange })
  return (
    <>
      <button type="button" aria-pressed={editor?.isActive('bold')} onClick={() => editor?.chain().focus().toggleBold().run()}>
        {labels.bold}
      </button>
      <RichTextContent editor={editor} className="prose" />
    </>
  )
}
```

- **TipTap is an optional peer.** Install it in the foundation that edits rich text —
  `@tiptap/core`, `@tiptap/pm`, `@tiptap/react` and `@tiptap/starter-kit` (3.x) — and load the
  editor lazily (`React.lazy`), so public pages carry none of it.
- **It edits** paragraphs, headings, bold, italic, underline, strike, code, links, lists, quotes,
  code blocks, line breaks, superscript and subscript (`toggleSuperscript()`, `toggleSubscript()`,
  Mod-. and Mod-,) and a divider (`setDivider()`, or `---` on its own line), with TipTap's commands
  and keys.
- **It keeps** everything else a stored text may hold — an image, an inset, a formula, a table —
  loaded and saved as it was.
- **`onChange`** gets each change as a backend stores it. `value` is read when the editor starts:
  give it a new `key` to load another document. `isEmptyRichText(doc)` tells an empty field from
  one with something in it.
- **`richTextLength(doc)`** counts a text as a field's `max_length` does: the characters a reader
  sees, with a new line or paragraph counting one and formatting nothing. Draw a counter with it,
  so it says what a save will.
- The toolbar, its words and its icons are yours.

The mock keeps rich text to the vocabulary as the backend does, refuses one over its field's
`max_length` as it refuses a string over its limit, and prints in its terminal what it left out — so an editor of your own that writes what a stored text can't hold shows at your
desk, not after a member's save.

## Translated fields

A field the Model declares `localized` holds a map of languages, `{ en: 'Hello', fr: 'Bonjour' }`,
or one plain value, which is the value in every language; a rich text holds one document per
language. A read answers it in the page's language — so that one value, written back as the
field's whole value, would become the value in every language, and the others would be lost.

**Read every language to edit.** `languages: 'all'` reads each translated field as stored. It is a
cache entry of its own, beside the read in the page's language:

```jsx
const { entity } = useEntity({ schema: '@/profile', uuid, languages: 'all' })
// entity.hydrated.items[0].data.bio → { en: '…', fr: '…' }, or one plain value
```

**Save one language.** `update` with `{ language }` takes each translated field you name as its value
in that language, merges it into the languages the item holds, and keeps every language of a
translated field you leave out:

```jsx
await writer.update(item.id, { ...item.data, bio: 'Bonjour' }, { language: 'fr' })
```

- It reads the item again for its other languages, and writes it guarded by the version you were
  shown: an item someone changed since is a `conflict`, never a merge into their change.
- A plain value gains a language only when a second one is added, and only you know which language
  it was written in: the site's default language, unless you name another — `{ language, plain }`.
- ⛔ **On a site with more than one language, an update without `{ language }` that gives a translated
  field one plain value is refused** (`kind: 'invalid'`, `title: 'Read In One Language'`) when the
  item was read in the page's language: it would replace every language. Pass `{ language }`, or read
  with `languages: 'all'` and write every language.

**Helpers**, for a form that edits the map itself — pure functions, for a `localized` field's value
only (a json field's `{ lat, lng }` is not a map of languages, and they cannot tell):

| | |
|---|---|
| `languagesOf(value)` | the languages it holds, its `@` metadata aside — `[]` for a plain value, which is every language |
| `inLanguage(value, languages?)` | its value as a read in a language answers it — by default the one on this page; a regional language reads its base language after it (`fr-CA`, then `fr`); `undefined` when it holds none |
| `withLanguage(value, language, next, { plain? })` | the value with one language set, the others and its `@` metadata kept; `next` undefined takes the language out; a plain value needs `plain`, the language it is written in |

## Access to an entry

Whoever administers an entry — its owner, someone given `admin` on it, or a role that
reaches it while the session is elevated — can give other people access to it: `read`,
`edit` or `admin`. An instructor enrols students in a course this way, or adds a
co-instructor; what you call it — "enrolled", "course staff", "shared with you" — is yours.
An entry someone was given lists for them with `via: 'grant'`.

```jsx
import { useAccess } from '@uniweb/api'

function Roster({ course }) {
  const { status, grants, grant, revoke, working } = useAccess({ schema: '@/course', uuid: course.uuid })
  if (status !== 'ready') return null              // 'forbidden': not this viewer's to give
  return (
    <>
      {grants.map((g) => (
        <p key={g.account_id}>
          {g.account?.handle} — {g.permission}
          <button disabled={working} onClick={() => revoke(g)}>Remove</button>
        </p>
      ))}
      <EnrolByHandle onSubmit={(handle) => grant({ handle }, 'read')} />
    </>
  )
}
```

- **`status`** — `ready` for whoever administers the entry: `owner`, `grants` (each with
  `account`, the person, and `permission`) and `pending`. `forbidden` for everyone else who
  can read it — the ordinary answer, so draw nothing. `absent` for no backend, nobody
  signed in, or an entry the viewer cannot read.
- **Naming a person.** By account id — a number, or anything carrying `account_id`: a
  candidate, a grant's `account`, an entity's `owner_id` — or by `{ handle }`, `{ uuid }`
  (an account's, as `viewer.uuid`) or `{ email }`. An address nobody holds gets an offer by
  mail, which waits in `pending` — but an organization's entry is given only to its
  members, so on a site's backend an address with no account is refused.
- **Many at once.** `grant([id, id, …], 'read')` gives a list of people, by account id, in
  one call, and answers `{ results: [{ account, ok, error? }] }` — each person on their
  own, so one refused leaves the rest given. `revoke([…])` takes a list back.
- **Giving again replaces.** `read` after `edit` lowers what the person had. Taking back
  what was never given answers the same as taking it back.
- `listAccessCandidates({ schema, uuid })` lists the people an entry may be given to: the
  members of its organization.
- **Giving it up.** Someone given access can give it up: `leaveAccess({ schema, uuid })`.
  When nothing is theirs to give up — they own it, or reach it through their
  organization — it is refused with `kind: 'rule'`, and `error.extensions.reason` says
  which.
- A type made from a data schema can be given unless its schema says `grantable: false`;
  one that cannot is refused `forbidden`, `error.extensions.reason: 'model_not_grantable'`.

Outside React: `grantAccess`, `revokeAccess`, `listAccess`, `listAccessCandidates` and
`leaveAccess` from `@uniweb/api/client`, each taking `{ schema, uuid, … }`.

## Selling: the store, a checkout, and what members hold

A site's engine can sell: the site's owner connects their payment account and sets the
store's offerings in the Solution Owner Console, and the site draws them. A purchase
gives the buyer read access to what an offering sells — a course — and, through it, to
what its references marked `sold_with` point to — the course's lessons, read with
`useEntity({ schema, uuid, via: course.uuid })`. A record bought lists for its buyer with
`via: 'entitlement'`.

The store reads here are a signed-in member's. **A visitor who isn't signed in** sees the
prices as records instead, through a site query on `@uniweb/catalog` that the site's
`blueprint.yml` opens to visitors, so the first page a visit lands on already shows them
(`uniweb guide backend`, *Selling*).

```jsx
import { useStore, offeringState } from '@uniweb/api'

function Buy({ uuid, href, words }) {
  const { status, store, offerings, checkout, checking } = useStore({ entity: uuid })
  if (status !== 'ready' || !offerings.length) return null   // 'none': the site sells nothing
  const offering = offerings[0]
  switch (offeringState(offering, store)) {
    case 'owned':
      return <a href={href}>{words.open}</a>
    case 'take':
      return <button onClick={() => checkout(offering)}>{words.free}</button>
    case 'not-eligible':
      return offering.who_may_buy ? <span>{offering.who_may_buy}</span> : null
    case 'not-ready':
      return null                                             // the owner has not connected payments
    default:
      return (
        <button disabled={checking != null} onClick={() => checkout(offering)}>
          {words.buy}
        </button>
      )
  }
}
```

- **`useStore({ entity })`** — `ready` with `store`, `{ catalog_uuid, info, offerings,
  payments_ready }`: each offering its `id`, `price` in the currency's smallest unit, the
  resolved `currency`, `charge_kind`, the record it sells as `entry` (`{ uuid, model_name,
  brief }`), and `owned` for the viewer. The visitors' catalog, a site query on
  `@uniweb/catalog`, names the same record as records do, `{ schema, entity, brief }`: its
  `entity` is this `uuid`, its `schema` this `model_name`. `entity` keeps only the offerings that sell that record. `none` on a site that
  sells nothing — the ordinary case, so draw nothing. `absent` with no backend or nobody
  signed in, since the store is a signed-in member's to read.
- **`offeringState(offering, store)`** — what to draw from that one read: `owned`,
  `not-eligible` (the owner sells it only to some teams' members, and the viewer is in none;
  show `offering.who_may_buy`, the owner's own words such as "Members only", when there are
  some — it never names a team), `take` (a one-off at `price: 0`, held at once with no
  payment), `not-ready` (the owner has not connected payments), or `buy`. Each offering
  carries `can_buy`, and `can_buy_reason: 'not_eligible'` when it is `false`.
- **`checkout(offering, { successUrl, cancelUrl, coupon, navigate })`** — opens the payment
  page and, by default, sends the buyer there; both addresses are this page unless you
  give others. It answers `{ url, held }`. A free one-off answers `{ url: null, held: true }`
  at once, and everything the viewer has read reads again. A refusal names why in
  `error.extensions.reason`: `payments_not_ready`, `coupon_not_applicable` (with
  `extensions.cause`: `not_found`, `expired`, …), `not_for_sale`, `not_eligible`. `checking` is the
  offering's id while one is out, and `checkoutError` the last refusal.
- **`useCoupon()`** — a code the buyer types before paying: `check(code)` previews it
  with the rules a checkout applies, and `coupon` holds the answer, `{ code, valid,
  discount, reason }`. A valid code's `discount` is `{ type: 'percent' | 'amount', value,
  currency?, duration: 'once' | 'repeating' | 'forever', duration_in_months? }`: what it
  takes off, and for a subscription how long. A code that cannot apply is an answer, not
  an error: `valid: false`, and `reason` one of `COUPON_CAUSE` (`@uniweb/api/wire`:
  `not_found`, `inactive`, `not_yet_valid`, `expired`, `max_redemptions`,
  `not_allowlisted`, `per_user_limit`, `no_discount`, `wrong_currency`). A backend may add
  a reason, so give your wording a fallback. A percent may be fractional (`12.5`); an amount
  is in the currency's smallest unit, like `price`. A code is for every priced offering, and
  a free one ignores it. `couponReason(coupon, offering)` says why a previewed code won't
  apply to one offering, or `null`: the preview's `reason`, or `wrong_currency` for an
  amount off in another currency than the offering's. Pass `applied`, the last valid code,
  to `checkout(offering, { coupon: applied })`. The checkout checks the code again, since it
  can run out between the two, and a refusal carries the same reason as
  `extensions.cause`. The hook draws
  nothing: the field, its label and the words for each reason are your foundation's.
  Outside React, `previewCoupon({ code })` answers the same.

  ```jsx
  const { checkout } = useStore()
  const { check, coupon, applied, checking, clear } = useCoupon()
  // <input onChange={(e) => { setCode(e.target.value); clear() }} />
  // <button disabled={checking} onClick={() => check(code)}>Apply</button>
  // const why = couponReason(coupon, offering) → why && (words[why] ?? words.other)
  // <button onClick={() => checkout(offering, { coupon: applied })}>Buy</button>
  ```
- **Paying in the page** — `checkout(offering, { coupon, inPage: true })` asks for the
  provider's own checkout form, embedded in the page, instead of sending the buyer away. It
  answers `{ url: null, held: false, payment }` and navigates nowhere. Mount the form in your
  own frame — kit's `<Overlay>` gives the modal, your foundation the box and its words — and
  await the outcome:

  ```jsx
  const { payment } = await checkout(offering, { coupon: applied, inPage: true })
  // <Overlay open onClose={payment.cancel}><div ref={payment.mount} /></Overlay>
  const outcome = await payment.done   // 'paid' · 'cancelled'
  if (outcome === 'paid') refresh()    // until the offering reads `owned`
  ```

  The form shows the line, the discount and the total, in the page's language (or
  `locale`), and handles a declined card itself. `payment.quote` (`{ amount_due_cents,
  discount_cents, currency }`) is the same total, for a summary of your own. `'paid'` is not
  yet ownership: the purchase is written when the provider's notice reaches the backend, so
  refresh until it reads `owned`. `done` rejects when the provider's script can't load. The
  script comes from the provider at first use, never bundled. Where the backend can't pay in
  the page, the answer is a `url` and `checkout` navigates as usual, so handle both. The
  local mock answers its own payment page.
- **After paying,** the buyer lands on `successUrl`. The purchase is written when the
  payment's notice reaches the backend, which can be a moment after they land, so the page
  there calls `refresh()` until the offering reads `owned`.
- **`useEntitlements()`** — what the viewer holds, for a "My courses" page: each `{ entity,
  sources, since }`, `sources` every way it is held (`purchase`, `subscription`, `comp`).
  What is read through a held record — a course's lessons — is not listed.
- **A member cancels a subscription on the site.** A record held by subscription also
  carries `subscriptions`, each `{ id, status, current_period_end, cancel_at_period_end }`,
  and `ends_at` once every way it is held is ending: the date access stops, for "Your
  membership ends on …". `useEntitlements()` gives `cancelSubscription(id)`, which ends it when
  the period paid for ends (access stays until then), and `resumeSubscription(id)`, which takes
  that back while the period runs. Each answers the subscription and reads the list again.
- **`useHolders({ schema, uuid })`** — who holds a record, for an instructor's roster: each
  `{ account, sources, since }`, oldest account first, `more()` reading the next page while
  `next` is not `null`. Only the record's owner, or someone given `admin` on it — an
  instructors' team the course is shared with at `admin` — may read it; anyone else who
  reads the record is `forbidden`, so draw nothing.

Outside React: `readStore`, `checkout({ catalog, offering, … })`, `offeringState`,
`listEntitlements`, `cancelSubscription(id)`, `resumeSubscription(id)` and
`listHolders({ schema, uuid, after, limit })` from
`@uniweb/api/client`.

## The inbox

The backend tells a member of what concerns them — an entry someone shared with them, an
invitation — in their inbox. A site draws it: a badge with the unread count, and the rows
when the member opens them.

```jsx
import { useNotifications } from '@uniweb/api'

function Badge() {
  const { unread } = useNotifications({ every: 60_000, list: false })   // read again once a minute
  return unread ? <span className="badge">{unread}</span> : null
}

function Inbox({ draw }) {
  const { status, notifications, markRead, dismiss, markAllRead } = useNotifications()
  if (status !== 'ready') return null
  return notifications.map((row) => draw(row, { open: () => markRead(row.id), dismiss: () => dismiss(row.id) }))
}
```

- **`unread`** — how many rows are neither read nor dismissed. There is no push: `every`
  (milliseconds) reads the count again on that cadence while the page is visible. Keep it
  light — a minute — and read the list when the member opens it.
- **`notifications`** — the newest page, each row as the backend sends it: `{ id, kind,
  actor_account_id, payload, read_at, created_at, … }`. `payload` is what the row shows, as
  it was when it was sent: for `kind: 'entity_shared'`, `{ entity_uuid, entity_model,
  permission, actor_handle }`. The kinds grow, so draw the ones you know and pass over the
  rest. `more()` reads the next page while `next` is not `null`; `onlyUnread: true` lists the
  unread rows alone, and `list: false` reads only the count.
- **`markRead(id)`, `dismiss(id)`, `markAllRead()`** — after each, the count and the list
  read again. A dismissed row leaves the list.
- `absent` with no backend or nobody signed in.

Outside React: `listNotifications`, `countNotifications`, `markNotificationRead`,
`dismissNotification` and `markAllNotificationsRead` from `@uniweb/api/client`.

## Rules, lists, and what stays in your foundation

The backend checks every write against the Model's declaration, and refuses to register
a schema with a declaration it does not take. So where a rule is written decides who
keeps it.

### On a field — checked on every write

| declare | the backend |
|---|---|
| `required: true` | refuses a write without the field |
| `max_length` on `string`, `text` | counts characters — each language of a localized value on its own |
| `min`, `max` on `int`, `decimal` | refuses a value outside them |
| `format` — `email`, `url` on `string` and `text`; `currency` on `string`; `markdown` on `text` | checks `email`, `url` and `currency` (an ISO 4217 code); `markdown` marks what the text is. A `url` is `http://` or `https://`: one written without a scheme that starts with a host name, `example.com/cv`, is stored as `https://example.com/cv`, and another scheme (`ftp:`, `mailto:`) or a path (`/about`) is refused — a backend from before 2026-10-15 takes any `scheme://…` and refuses `example.com`. It is also one a browser can open: a port above 65535, an unclosed `[`, a character no host may hold or an empty host is refused, by the mock as by a backend since 2026-10-17 |
| `pattern` on `string` | refuses a value the regular expression does not match whole — `'[A-Z]{2}[0-9]{4}'` is a code like `AB1234`, not one somewhere in the value; a `url` is matched as stored. A backend from before 2026-10-15 refuses the declaration |
| `string` and `text` — translatable unless `translatable: false` | holds one string for every language, or one per language (`localized` in the definition) |
| `format: year-month` or `format: year` on `date` | holds a month, `'2024-05'`, or a year, `'2024'` — ISO 8601's reduced precision, stored as written, and always text: a year written as the number `2024` is refused (a backend from before 2026-10-14 refuses the declaration). With no `format`, a `date` holds a day, `2024-05-14` — written short, `2024-5-3`, it is stored in full |
| `mime_types`, `max_size` on `file` | keeps an upload to those types (`'image/*'`) and that many bytes |
| `enum: [...]` | keeps the field to those values — in the definition, as its section's `one_of` rule |
| `options: '@/lists/countries'` | keeps the value to an item of that section — an item of another is `409`, `kind: 'rule'` |

A refused value is `kind: 'invalid'`, its `extensions` naming the field (`data.title`,
`data.label.fr` for one language), the `rule` it broke and the bound
(`{ rule: 'max_length', max_length: 250 }`, `{ rule: 'format', format: 'year-month' }`,
`{ rule: 'pattern', pattern: '[A-Z]{2}[0-9]{4}' }`). An
`enum`'s refusal, `rule: 'one_of'`, names its field too — a backend from before 2026-10-14
names it only in `detail`.

⛔ **A declaration the backend does not take stops your build first**, naming the field and
the key — a `format` its kind does not take (`month-day` on a `date`, `year` on an `int`), a
key a data schema does not have (`maxLength` — it is `max_length`), one the backend does not
check yet (`min_length`), a field's `help` (write it as its `description`), or a `pattern` in
syntax a backend reads differently from JavaScript — look-around, a back-reference, a named
group, a flag such as `(?i)`, a `\p{…}` class. `uniweb validate` reports the same. A backend
refuses the whole schema for any of them.

### On a section — rules across fields, and across items

A section's `constraints` — a list of rules, in its definition as `rules`. In a schema
written with `fields:`, they sit beside `fields:` and rule its one section; a rule on one
field's own declaration is refused, since it names the section's fields:

| rule | keeps |
|---|---|
| `{ kind: 'exclusive', fields: [...] }` | at most one of the fields set — "another organization" beside a picked one |
| `{ kind: 'required_one_of', fields: [...] }` | at least one of them set |
| `{ kind: 'required_when', field, when: { field, equals } }` | the field set — not absent, `null` or `''` — whenever another field equals a value |
| `{ kind: 'at_most_one_where', field, equals }` | at most one of an entry's items in the section holding the value: one primary address |
| `{ kind: 'field_order', before, after }` | one date no later than another |
| `{ kind: 'unique_field', field }`, `{ kind: 'unique_combination', fields }` | a value — or values together — once among an entry's items in the section |
| `{ kind: 'max_items', value }`, `{ kind: 'min_items', value }` | how many items the section holds — `min_items` refuses a delete below it, and does not make anyone add one |
| `{ kind: 'show_when', field, when: { field, equals } }` | nothing: when a form shows a field — read it from the definition |

### Shared lists

Put the lists your fields pick from in **one lists type, a section per list** — not a
type per list — and its entries where the people who should see them can read them.
Then:

- **A field that picks from one** names its section in `options:` (`'@/lists/countries'`,
  a nested one by its path, `'@/lists/countries/subdivisions'`), and `useChoices` offers
  it. A lists type with one list may be named alone (`'@/countries'`); with several, the
  build asks which. A field cannot pick from a section of its own type.
- **A list too long for a dropdown** is searched: `q` with `searchIn`, a page at a time.
- **A dependent list** — a country, then one of its provinces — is a section nested in
  the other: `countries` holding `subdivisions`, a field picking from each. The second
  field's choices are `useChoices({ …, parent: country })`, and it holds only a province.
- **A list in levels** — a discipline, then its branches — is a section whose items nest
  (`self_nesting: true`): read it a level at a time with `parent`.
- **A list people may add to** is one they may edit: who may write an entry's items is
  who may edit the entry. They add a choice with `useEntityWriter` on the lists entry,
  and `refresh()` reads the choices again.

### What stays in your foundation

The backend keeps content and checks it. How a field is edited is your foundation's — the
toolbar of a rich text field, a default for a new entry, a field shown read-only, an
autocomplete, a value computed from others (a currency converted, shares summed to 100
before an entry is complete). None of these is a declaration the backend keeps.

⭐ **Who may change a field is who may edit its entry** — the backend decides access per
entry, never per field. A field only some people may change belongs on an entry only they
edit.

## The service on your machine

Building against a live service is slow and puts a shared database behind your
experiments. Name a local one in `site.yml`:

```yaml
services:
  backend: true                # ask your host for it, on a site you publish
$devBackend: ./mock/api.js    # what answers it in `uniweb dev`; never published
```

```js
// mock/api.js
import { createMockBackend } from '@uniweb/api/mock'

export default createMockBackend({
  seed: {
    accounts: [
      { username: 'me', password: 'me', operator: true },   // runs the site, and gets the Admin link
      { username: 'member', password: 'member' },
    ],
    schemas: {
      '@/track': {
        sections: {
          track: { kind: 'single', brief: true, fields: { name: { type: 'string', required: true } } },
          sessions: { kind: 'multi', fields: { title: { type: 'string', required: true } } },
        },
      },
    },
    entities: [
      {
        uuid: '01926d5e-0000-7000-8000-000000000001',    // a UUID, as on the wire
        model: '@/track',
        items: [{ section: 'track', data: { name: 'Main hall' } }],
      },
    ],
  },
}).fetch
```

`uniweb dev` mounts it at an address of its own on the dev server, and hands your site that
address the way a host hands over its own — same origin, so cookies behave as they will in
production, and nothing in your site's configuration changes between the two.

⭐ **The mock answers what the backend answers** — the same statuses, bodies and
refusals, for every route this package uses. It enforces what your schemas declare —
which sections are insert-only, the fields a section takes and their rules (`required`,
`max_length`, `min` and `max`, a date's form, an `enum`, the `email` and `url` formats, a
`pattern`, a choice from a list), a section's `required_when` and `at_most_one_where`, one
item of a one-item section per parent, and the uuids a create gives its items. It keeps a day
and a `url` as the backend stores them, answers a definition in the page's language from a
seed schema's `i18n`, and it is as strict as the backend about requests, so a mistake fails
here rather than in front of a user.
Everyone signed in reads and writes their own entities, and a member nothing of anyone
else's (`memberFloor: 'read'` in the seed models a service set up to let members read
each other's — or per Model, `memberFloor: { '@/course': 'read' }`, so the
operator's content is shared while each member's own records stay private). The
operator, as on a real site, reads every member's entities and changes them only once
elevated, with its password, for fifteen minutes. The mail the backend would send — a sign-up's
confirmation, a password reset — is printed where the mock runs, in the terminal of
`uniweb dev`, its link on your site's root as the backend's is, so following it is
trying your page; the messages are in `mock.outbox` too. To try an invitation, seed one:
`offers: [{ email: 'guest@example.test', invitations: 1 }]` is mailed when the mock starts,
and claiming it — or signing up with that address and confirming it — leaves the
invitation waiting. An offer to an address a seeded account holds waits for that account
from the start.
The operator's Admin link answers too, landing on a page of the mock's own — the Solution Owner
Console is not part of it. State is in memory: restart to reset — or, for a demo's
"start over", `getClient().request('POST', '/_mock/reset')` makes it the seed's again; no
backend answers that route.

Whoever administers an entry gives people access to it and takes it back, as on the
backend, and deleting an entry takes `admin` on it. A seeded entity can start with access
given — `grants: { member: 'read' }` — and with units in the seed, a create can land in one:

```js
units: [
  { handle: 'science', name: 'Science' },
  { handle: 'intro-101', name: 'Intro', parent: 'science', members: ['me', 'member'], floor: { '@/lesson': 'read' } },
],
entities: [{ model: '@/lesson', owner: 'me', unit: 'intro-101', items: [...] }],
```

`members` are placed in the unit, and its `floor` — as `memberFloor`, which is the root's —
covers what lands in it, for them and for those placed in the units below it. The mock
models no roles but the operator's: no reader or editor held at a unit, and nothing a
reference opens but what a purchase does (below).

To try a store, seed one, with an offering per record it sells:

```js
seed: {
  // …accounts, schemas and entities as above
  store: {
    info: { name: { en: 'Bluewater Academy' }, currency: 'CAD' },
    offerings: [
      { entry: '01926d5e-0000-7000-8000-0000000c0001', price: 4900 },   // a seeded course, 49.00
      { entry: '01926d5e-0000-7000-8000-0000000c0002', price: 0 },      // a free one
    ],
  },
  coupons: [
    'WELCOME10',                                            // applies, with no discount to preview
    { code: 'HALF', type: 'percent', value: 50, duration: 'once' },   // previews what it takes off
    { code: 'OLD', cause: 'expired' },                     // cannot apply, and says why
  ],
  entitlements: [{ username: 'guest', entity: '01926d5e-0000-7000-8000-0000000c0002' }],
  notifications: [{ to: 'guest', from: 'ada', payload: { entity_uuid: '…', entity_model: '@/track', permission: 'read', actor_handle: 'ada' } }],
}
```

A free offering is held at once. A priced one sends the buyer to a payment page of the
mock's own, which takes no payment: complete it, and the buyer holds the record and lands
on the checkout's `successUrl`; cancel, and nothing is written. A holder reads the record
and, through it (`via`), what its references marked `sold_with` point to, three steps deep.
Only whoever administers a record reads who holds it. `payments_ready: false` in the
`store` tries a site whose owner has not connected payments yet. The mock models one
record per offering, and no renewal, refund or discount. Each account has an inbox, and an
entry given to a person adds a row to theirs, as the backend does.

Name a seed's types as your foundation's calls send them under `uniweb dev`: your own as
`@/track`, any other in full — the mock matches a name exactly, so `@std/person` is not
`@/person`. Real-backend testing is a job for a built foundation, which sends your own types in
full. Write the schemas as you write them for a backend — `type: 'int'`, `multiple: true`,
`grantable: false` for a type whose entries are never shared, `options:` — and the mock's definition answers what a backend keeps of them, so a key no
backend takes is left out of it (a backend refuses it when you register). Seed a list's
choices as items of a lists entry, each item holding the items that sit under it:

```js
{ section: 'countries', uuid: '01926d5e-0000-7000-8000-0000000c0001', data: { code: 'CA', label: { en: 'Canada' } }, items: [
  { section: 'countries/subdivisions', data: { name: { en: 'Ontario' } } },
] }
```

An item's uuid is new each time the mock starts unless the seed gives one, as Canada has
above: a UUID no other item has. That is how a seeded entry picks a choice — `country:
'01926d5e-0000-7000-8000-0000000c0001'` in a seeded CV reads back as Canada.

A field whose `options:` names no section of a seeded Model is reported when the mock
starts, and offers no choices — a backend refuses to register it.

There is also a standalone server, for a frontend that is not a Uniweb site — `--site`
names that frontend's origin, where the mail's links land:

```bash
npx uniweb-api-mock --port 8787 --site http://localhost:3000
```

The mock is for building with no engine at hand. For exactly what production does, the
Docker Developer Edition runs the real Application Engine and its database on your machine,
and the `uniweb` CLI publishes a site to it as it does to Uniweb.

## Outside React

`@uniweb/api/client` carries the same operations as plain functions and imports no
React: `probeSession`, `signIn`, `providerReturn`, `forgetProviderReturn`, `signInReturnPath`,
`sendFeedback`, for an emailed code, `requestEmailCode`,
`confirmEmailCode`, `confirmEmailLink` and `forgetEmailCode`, `resendVerification`,
`listEntities`, `mayDo`, `readMayCreate`, `readEntity`, `writeItems`,
`createEntity`, `deleteEntity`, `adminHref`, for elevation, `elevate`, `lower`,
`elevateWithProvider`, `requestElevationCode`, `elevateWithCode`, `isElevated` and
`rolesInFull`, for the links the backend mails,
`mailedLink`, `verifyEmail`, `claimOffer` and `forgetMailedLink`, for invitations,
`listInvitations`, `acceptInvitation` and `declineInvitation`, for units, `listUnits`, and for
access to an entry, `listAccess`, `listAccessCandidates`, `grantAccess`, `revokeAccess` and
`leaveAccess`, and for translated fields, `languagesOf`, `inLanguage` and `withLanguage` —
`readEntity({ …, languages: 'all' })` reads every language.

A plain function answers as its hook does, not with the bare value: `readEntity()` answers
`{ status, entity }`, `status` `'ready'` or `'absent'`, so read the entry from `.entity`:

```js
const { status, entity } = await readEntity({ schema: '@/photo', uuid })
if (status === 'ready') show(entity)
```

## A member's feedback

A signed-in member can send the people who run the site what they think, or what went
wrong; they read it in the Solution Owner Console, and there is nothing to read back.

```jsx
const { send, status } = useFeedback()
send({ message, kind: 'problem', rating: 4 })   // kind: 'general' | 'idea' | 'problem'; rating: 1 to 5
```

`page` is sent as the path the member is on. A message holds 1 to 5,000 characters, and a
member sends at most ten an hour (`kind: 'rate-limited'`). Outside React: `sendFeedback`.

## A member's uploads

A member can upload files to the site's backend: a car's photos, a course's handout. What comes back,
one per file, is what an entry stores.

```jsx
import { useUpload } from '@uniweb/api'

const { upload, status, error } = useUpload({ entity: vehicle.uuid })   // the entry the files are for
const photos = await upload(input.files)
// [{ url, assetId, assetExt, name, type, size, prepared, note? }]: store `url` in the entry
```

**Each file is prepared before it goes up**, by the rule every Uniweb client applies, in the browser:

- **A picture becomes a WebP** at quality 85 when that makes it at least 10% smaller, or when it needs
  turning: it is turned upright as its camera said, its colour managed into sRGB. Alpha is kept, and
  nothing is scaled.
- **Kept in its own format**, a picture loses where it was taken and the camera that took it, without
  being re-encoded: a WebP, an AVIF, an animated GIF, PNG or WebP (whose frames a canvas would lose),
  and any picture this browser can't convert. Safari has no WebP encoder, so there every picture is
  kept so.
- **A video** loses its metadata boxes in place (MP4, QuickTime); a browser encodes none.
- **SVG and ICO** go up as they are. `keepFormat: true` keeps pictures other software fetches by their
  address, such as a favicon or a social image, in their format.

`prepared` says which: `converted`, `kept` or `as-is`. `note` says what to tell the member:
`unconverted`, a TIFF or HEIC this browser couldn't convert, which not every browser draws (a page's
picture needs it as a JPEG); `unreduced`, a video over the rule's bitrate, uploaded as it is.

The same bytes are one file: uploading it again sends nothing. The storage is charged to the entry's
owner, and the member must be able to edit the entry. A full store is `kind: 'full'`, its
`extensions` holding `used_bytes`, `limit_bytes` and `needed_bytes`. Outside React: `uploadFiles`.

## When the backend offers something this package doesn't

Every call above keeps your foundation out of the backend's routes. When the backend offers
something this package has no call for yet, `getClient().request(method, path, { query, body })`,
from `@uniweb/api/client`, sends it to the site's backend with the session and the header the
backend asks of every write. Use it only when there is no call for what you need: a route you
name this way is yours to keep up with as the backend changes, and when a call for it arrives
here, move to the call.

## License

Apache-2.0

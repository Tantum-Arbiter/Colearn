'use client';

import Image from 'next/image';
import { FormEvent } from 'react';
import { useLanguage } from '@/i18n/LanguageContext';

const CONTACT = 'contact@earlyroots.co.uk';

const LABEL =
  'block font-rounded text-sm font-semibold text-poster-navy lg:text-[length:calc(7.6*var(--w))] lg:leading-[1.3]';
const FIELD =
  'mt-1.5 w-full rounded-full border border-[#E7E0D8] bg-white px-4 py-2.5 text-poster-navy placeholder:text-poster-body/50 lg:mt-[calc(3*var(--w))] lg:h-[calc(17*var(--w))] lg:px-[calc(10*var(--w))] lg:py-0 lg:text-[length:calc(7.8*var(--w))]';

export default function SchoolForm() {
  const { t } = useLanguage();

  const writeEmail = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const answers = new FormData(event.currentTarget);
    const said = (field: string) => String(answers.get(field) ?? '').trim();
    const lines = [
      `${t.educators.formName}: ${said('name')}`,
      `${t.educators.formEmail}: ${said('email')}`,
      `${t.educators.formSchool}: ${said('school')}`,
      `${t.educators.formRole}: ${said('role')}`,
      '',
      said('message'),
    ];
    const subject = encodeURIComponent(t.educators.mailSubject);
    const body = encodeURIComponent(lines.join('\n'));
    window.open(`mailto:${CONTACT}?subject=${subject}&body=${body}`, '_self');
  };

  return (
    <section
      id="get-started"
      className="relative bg-poster-cream px-4 py-16 sm:px-6 lg:h-[calc(175*var(--w))] lg:p-0"
    >
      <Image src="/art/educators/form.webp" alt="" fill sizes="(min-width: 1024px) 100vw, 1px" className="hidden object-fill lg:block" />

      <div className="relative mx-auto max-w-2xl lg:absolute lg:left-[calc(346*var(--w))] lg:top-[calc(27*var(--w))] lg:mx-0 lg:w-[calc(212*var(--w))] lg:max-w-none">
        <h2 className="font-rounded text-3xl font-semibold leading-tight text-poster-navy lg:text-[length:calc(16.5*var(--w))] lg:font-bold lg:leading-[1.28]">
          {t.educators.getStartedTitle}
          <span className="block text-[#2563EB]">{t.educators.getStartedTitleHighlight}</span>
        </h2>
        <p className="mt-3 text-poster-body lg:mt-[calc(6*var(--w))] lg:w-[calc(205*var(--w))] lg:text-[length:calc(8.6*var(--w))] lg:leading-[1.4]">
          {t.educators.getStartedSubtitle}
        </p>
      </div>

      <form
        action={`mailto:${CONTACT}`}
        method="post"
        encType="text/plain"
        onSubmit={writeEmail}
        className="relative mx-auto mt-8 grid max-w-2xl gap-4 rounded-3xl bg-[#FFFBF7] p-6 shadow-card sm:grid-cols-2 lg:absolute lg:left-[calc(568*var(--w))] lg:top-[calc(11*var(--w))] lg:mx-0 lg:mt-0 lg:w-[calc(430*var(--w))] lg:max-w-none lg:gap-x-[calc(14*var(--w))] lg:gap-y-[calc(4*var(--w))] lg:rounded-[calc(15*var(--w))] lg:px-[calc(19*var(--w))] lg:pb-[calc(8*var(--w))] lg:pt-[calc(7*var(--w))]"
      >
        <label className={LABEL}>
          {t.educators.formName}
          <input name="name" required autoComplete="name" placeholder={t.educators.formNamePlaceholder} className={FIELD} />
        </label>
        <label className={LABEL}>
          {t.educators.formEmail}
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder={t.educators.formEmailPlaceholder}
            className={FIELD}
          />
        </label>
        <label className={LABEL}>
          {t.educators.formSchool}
          <input name="school" autoComplete="organization" placeholder={t.educators.formSchoolPlaceholder} className={FIELD} />
        </label>
        <label className={LABEL}>
          {t.educators.formRole}
          <select name="role" defaultValue="" className={FIELD}>
            <option value="">{t.educators.formRoleSelect}</option>
            <option>{t.educators.formRoleTeacher}</option>
            <option>{t.educators.formRoleLibrarian}</option>
            <option>{t.educators.formRoleAdmin}</option>
            <option>{t.educators.formRoleOther}</option>
          </select>
        </label>
        <label className={`${LABEL} sm:col-span-2`}>
          {t.educators.formMessage}
          <textarea
            name="message"
            rows={3}
            placeholder={t.educators.formMessagePlaceholder}
            className="mt-1.5 w-full resize-none rounded-2xl border border-[#E7E0D8] bg-white px-4 py-3 text-poster-navy placeholder:text-poster-body/50 lg:mt-[calc(2*var(--w))] lg:h-[calc(29*var(--w))] lg:rounded-[calc(9*var(--w))] lg:px-[calc(10*var(--w))] lg:py-[calc(5*var(--w))] lg:text-[length:calc(7.8*var(--w))]"
          />
        </label>
        <button
          type="submit"
          className="rounded-full bg-gradient-to-r from-[#1646BA] to-[#39D9D5] py-3.5 font-rounded text-lg font-semibold text-white shadow-soft hover:-translate-y-0.5 active:scale-[0.98] sm:col-span-2 lg:mt-[calc(4*var(--w))] lg:h-[calc(24*var(--w))] lg:py-0 lg:text-[length:calc(10.6*var(--w))] lg:font-bold"
        >
          {t.educators.formSubmit}
        </button>
        <p className="text-center text-sm text-poster-body sm:col-span-2 lg:text-[length:calc(7*var(--w))] lg:leading-[1.3]">
          {t.educators.formNote}
        </p>
      </form>
    </section>
  );
}

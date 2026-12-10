import {
  BulletList,
  CertItem,
  CustomContent,
  educationTitle,
  hasCustomContent,
  labelOf,
  ContactLink,
} from './shared.jsx';

const H = ({children}) => <h2 className="text-[11.5px] font-bold uppercase tracking-[0.18em] text-gray-900 border-b-2 border-gray-900 pb-0.5 mb-2 mt-4 break-after-avoid">{children}</h2>;

const CustomBlock = ({ label, content }) => {
  if (!hasCustomContent(content)) return null;
  return <div><H>{label}</H><CustomContent content={content} /></div>;
};

export const FinanceTemplate = ({ data }) => {
  const {
    sectionsConfig, personalInfo, summary, experience, education, skills,
    projects, certifications, achievements, languages, customSections,
  } = data;

  const renderSection = (sec) => {
    if (sec.type === 'custom') return <CustomBlock key={sec.id} label={labelOf(sec)} content={(customSections||{})[sec.id]}/>;
    switch (sec.key) {
      case 'basics': return null;
      case 'summary': return summary ? (<div key="summary" className="mb-2"><H>{labelOf(sec, 'Executive Profile')}</H><p className="text-[11px] text-gray-700 leading-relaxed break-words whitespace-pre-line">{summary}</p></div>) : null;
      case 'experience': return experience?.length ? (<div key="experience" className="mb-2"><H>{labelOf(sec, 'Professional Experience')}</H>{experience.map((e,i)=>(
        <div key={i} className="mb-3 break-inside-avoid">
          <div className="flex items-baseline justify-between gap-1 flex-wrap">
            <span className="text-[12px] font-bold text-gray-900 break-words min-w-0">{e.position}</span>
            <span className="text-[10.5px] text-gray-600 font-medium shrink-0 whitespace-nowrap">{e.duration}</span>
          </div>
          <div className="text-[11px] text-gray-600 mb-0.5 break-words">{e.company}{e.location?` | ${e.location}`:''}{e.employmentType?` | ${e.employmentType}`:''}</div>
          {e.summary&&<p className="text-[11px] text-gray-700 mb-0.5 leading-relaxed break-words">{e.summary}</p>}
          {e.responsibilities?.length>0&&<ul className="space-y-0.5 pl-3">{e.responsibilities.map((r,j)=><li key={j} className="text-[11px] text-gray-700 leading-relaxed break-words break-inside-avoid" style={{listStyle:'disc'}}>{r}</li>)}</ul>}
        </div>))}</div>) : null;
      case 'skills': return skills?.length ? (<div key="skills" className="mb-2"><H>{labelOf(sec, 'Core Competencies')}</H><div className="grid grid-cols-3 gap-x-4 gap-y-1 px-1">{(Array.isArray(skills)?skills:[skills]).map((s,i)=><div key={i} className="text-[11px] text-gray-700 font-medium break-words break-inside-avoid">{s}</div>)}</div></div>) : null;
      case 'education': return education?.length ? (<div key="education" className="mb-2"><H>{labelOf(sec, 'Education')}</H>{education.map((e,i)=>(
        <div key={i} className="mb-2 break-inside-avoid">
          <div className="flex items-baseline justify-between gap-1 flex-wrap"><span className="text-[12px] font-bold text-gray-900 break-words">{educationTitle(e) || e.institution}</span><span className="text-[10.5px] text-gray-600 shrink-0 whitespace-nowrap">{e.year}</span></div>
          <div className="text-[11px] text-gray-600 break-words">{e.institution}</div>
          {(e.gpa||e.details)&&<div className="text-[10.5px] text-gray-500 break-words">{[e.gpa,e.details].filter(Boolean).join(' — ')}</div>}
        </div>))}</div>) : null;
      case 'certifications': return certifications?.length ? (<div key="certifications" className="mb-2"><H>{labelOf(sec, 'Certifications & Licenses')}</H><div className="space-y-0.5">{certifications.map((c,i)=><CertItem key={i} cert={c} className="text-[11px] text-gray-700 break-words break-inside-avoid" />)}</div></div>) : null;
      case 'projects': return projects?.length ? (<div key="projects" className="mb-2"><H>{labelOf(sec, 'Key Projects')}</H>{projects.map((p,i)=>(
        <div key={i} className="mb-2.5 break-inside-avoid">
          <div className="flex items-baseline gap-x-2 flex-wrap"><span className="text-[12px] font-bold text-gray-900 break-words min-w-0">{p.name}</span>{p.role&&<span className="text-[10.5px] text-gray-400 break-words">({p.role})</span>}</div>
          {p.technologies&&<div className="text-[11px] text-gray-600 mb-0.5 break-words">Scope: {p.technologies}</div>}
          {(p.link||p.github)&&<div className="text-[10px] text-gray-400 mb-0.5 break-all">{[p.link,p.github].filter(Boolean).join(' · ')}</div>}
          {p.description&&<p className="text-[11px] text-gray-700 leading-relaxed break-words">{p.description}</p>}
          {p.highlights?.length>0&&<BulletList items={p.highlights} className="mt-0.5 space-y-0.5 pl-3" />}
        </div>))}</div>) : null;
      case 'achievements': return achievements?.length ? (<div key="achievements" className="mb-2"><H>{labelOf(sec, 'Awards & Achievements')}</H><ul className="space-y-0.5 pl-3">{achievements.map((a,i)=><li key={i} className="text-[11px] text-gray-700 leading-relaxed break-words break-inside-avoid" style={{listStyle:'disc'}}>{a}</li>)}</ul></div>) : null;
      case 'languages': return languages?.length ? (<div key="languages" className="mb-2"><H>{labelOf(sec, 'Languages')}</H><p className="text-[11px] text-gray-700 break-words">{languages.join('  |  ')}</p></div>) : null;
      default: return <CustomBlock key={sec.id} label={labelOf(sec)} content={(customSections||{})[sec.id]}/>;
    }
  };

  const activeSections = (sectionsConfig||[]).filter((s)=>s.visible);

  return (
    <div className="resume-template finance max-w-4xl mx-auto bg-white px-8 pt-2 font-sans overflow-hidden">
      {personalInfo&&(
        <div className="mb-4 pb-3 border-b-4 border-gray-900">
          <h1 className="text-[24.5px] font-bold text-gray-900 break-words">{personalInfo.fullName}</h1>
          {personalInfo.title&&<div className="text-[11.5px] text-gray-600 font-medium mt-0.5 mb-2 break-words">{personalInfo.title}</div>}
          <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-[10.5px] text-gray-600">
            {personalInfo.email&&<span className="break-all">{personalInfo.email}</span>}
            {personalInfo.phone&&<span className="break-words">{personalInfo.phone}</span>}
            {personalInfo.location&&<span className="break-words">{personalInfo.location}</span>}
            {personalInfo.linkedin&&<ContactLink url={personalInfo.linkedin} className="break-all" tone="light" />}
            {personalInfo.github&&<ContactLink url={personalInfo.github} className="break-all" tone="light" />}
            {personalInfo.portfolio&&<ContactLink url={personalInfo.portfolio} className="break-all" tone="light" />}
            {personalInfo.leetcode&&<ContactLink url={personalInfo.leetcode} className="break-all" tone="light" />}
          </div>
        </div>
      )}
      {activeSections.filter((s)=>s.key!=='basics').map((sec)=>renderSection(sec))}
    </div>
  );
};

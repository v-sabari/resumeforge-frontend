import {
  BulletList,
  CertItem,
  CustomContent,
  educationTitle,
  hasCustomContent,
  labelOf,
  ContactLink,
} from './shared.jsx';

const H = ({children}) => <h2 className="text-[10.5px] font-bold uppercase tracking-[0.22em] text-teal-800 border-b-2 border-teal-400 pb-0.5 mb-1.5 mt-3 break-after-avoid">{children}</h2>;

const CustomBlock = ({ label, content }) => {
  if (!hasCustomContent(content)) return null;
  return <div><H>{label}</H><CustomContent content={content} /></div>;
};

export const MedicalTemplate = ({ data }) => {
  const {
    sectionsConfig, personalInfo, summary, experience, education, skills,
    projects, certifications, achievements, languages, customSections,
  } = data;

  const renderSection = (sec) => {
    if (sec.type === 'custom') return <CustomBlock key={sec.id} label={labelOf(sec)} content={(customSections||{})[sec.id]}/>;
    switch (sec.key) {
      case 'basics': return null;
      case 'summary': return summary ? (<div key="summary" className="mb-2"><H>{labelOf(sec, 'Professional Summary')}</H><p className="text-[11px] text-gray-700 leading-relaxed break-words whitespace-pre-line">{summary}</p></div>) : null;
      case 'experience': return experience?.length ? (<div key="experience" className="mb-2"><H>{labelOf(sec, 'Clinical Experience')}</H>{experience.map((e,i)=>(
        <div key={i} className="mb-3 break-inside-avoid">
          <div className="flex items-baseline justify-between gap-1 flex-wrap">
            <span className="text-[12px] font-bold text-gray-900 break-words min-w-0">{e.position}</span>
            <span className="text-[10.5px] text-teal-700 font-medium shrink-0 whitespace-nowrap">{e.duration}</span>
          </div>
          <div className="text-[11px] text-gray-500 mb-0.5 break-words">{e.company}{e.location?` · ${e.location}`:''}{e.employmentType?` · ${e.employmentType}`:''}</div>
          {e.summary&&<p className="text-[11px] text-gray-600 mb-0.5 leading-relaxed break-words">{e.summary}</p>}
          {e.responsibilities?.length>0&&<ul className="space-y-0.5">{e.responsibilities.map((r,j)=><li key={j} className="flex gap-2 text-[11px] text-gray-600 leading-relaxed break-words break-inside-avoid"><span className="mt-[2px] text-teal-600 shrink-0">—</span><span className="break-words min-w-0">{r}</span></li>)}</ul>}
        </div>))}</div>) : null;
      case 'skills': return skills?.length ? (<div key="skills" className="mb-2"><H>{labelOf(sec, 'Skills & Competencies')}</H><div className="grid grid-cols-2 gap-y-0.5 gap-x-6 px-1">{(Array.isArray(skills)?skills:[skills]).map((s,i)=><div key={i} className="text-[11px] text-gray-700 flex items-center gap-1.5 break-words break-inside-avoid"><span className="w-1 h-1 rounded-full bg-teal-600 shrink-0"></span><span className="break-words min-w-0">{s}</span></div>)}</div></div>) : null;
      case 'certifications': return certifications?.length ? (<div key="certifications" className="mb-2"><H>{labelOf(sec, 'Licenses & Certifications')}</H><div className="space-y-0.5">{certifications.map((c,i)=><CertItem key={i} cert={c} className="text-[11px] text-gray-700 break-words break-inside-avoid" />)}</div></div>) : null;
      case 'education': return education?.length ? (<div key="education" className="mb-2"><H>{labelOf(sec, 'Education & Training')}</H>{education.map((e,i)=>(
        <div key={i} className="mb-2 break-inside-avoid">
          <div className="flex items-baseline justify-between gap-1 flex-wrap"><span className="text-[12px] font-bold text-gray-900 break-words">{educationTitle(e) || e.institution}</span><span className="text-[10.5px] text-teal-700 font-medium shrink-0 whitespace-nowrap">{e.year}</span></div>
          <div className="text-[11px] text-gray-500 break-words">{e.institution}</div>
          {(e.gpa||e.details)&&<div className="text-[10.5px] text-gray-500 break-words">{[e.gpa,e.details].filter(Boolean).join(' — ')}</div>}
        </div>))}</div>) : null;
      case 'projects': return projects?.length ? (<div key="projects" className="mb-2"><H>{labelOf(sec, 'Research & Projects')}</H>{projects.map((p,i)=>(
        <div key={i} className="mb-2.5 break-inside-avoid">
          <div className="flex items-baseline gap-x-2 flex-wrap"><span className="text-[12px] font-bold text-gray-900 break-words min-w-0">{p.name}</span>{p.role&&<span className="text-[10.5px] text-gray-400 break-words">({p.role})</span>}</div>
          {p.technologies&&<div className="text-[11px] text-teal-700 mb-0.5 break-words">Tech: {p.technologies}</div>}
          {(p.link||p.github)&&<div className="text-[10px] text-gray-400 mb-0.5 break-all">{[p.link,p.github].filter(Boolean).join(' · ')}</div>}
          {p.description&&<p className="text-[11px] text-gray-600 leading-relaxed break-words">{p.description}</p>}
          {p.highlights?.length>0&&<BulletList items={p.highlights} className="mt-0.5 space-y-0.5 pl-3" />}
        </div>))}</div>) : null;
      case 'achievements': return achievements?.length ? (<div key="achievements" className="mb-2"><H>{labelOf(sec, 'Honors & Achievements')}</H><ul className="space-y-0.5">{achievements.map((a,i)=><li key={i} className="flex gap-2 text-[11px] text-gray-600 leading-relaxed break-words break-inside-avoid"><span className="mt-[2px] text-teal-600 shrink-0">—</span><span className="break-words min-w-0">{a}</span></li>)}</ul></div>) : null;
      case 'languages': return languages?.length ? (<div key="languages" className="mb-2"><H>{labelOf(sec, 'Languages')}</H><p className="text-[11px] text-gray-700 break-words">{languages.join('  ·  ')}</p></div>) : null;
      default: return <CustomBlock key={sec.id} label={labelOf(sec)} content={(customSections||{})[sec.id]}/>;
    }
  };

  const activeSections = (sectionsConfig||[]).filter((s)=>s.visible);

  return (
    <div className="resume-template medical max-w-4xl mx-auto bg-white font-sans overflow-hidden">
      {personalInfo&&(
        <div>
          <div className="px-8 pt-4 pb-2 flex items-end justify-between gap-3 flex-wrap">
            <div className="min-w-0">
              <h1 className="text-[22.5px] font-light text-gray-900 leading-tight break-words">{personalInfo.fullName}</h1>
              {personalInfo.title&&<div className="text-[12.5px] text-teal-700 font-medium mt-0.5 break-words">{personalInfo.title}</div>}
            </div>
          </div>
          <div className="bg-teal-700 text-white px-8 py-2 flex flex-wrap gap-x-4 gap-y-0.5 text-[10px]">
            {personalInfo.email&&<span className="break-all">{personalInfo.email}</span>}
            {personalInfo.phone&&<span className="break-words">{personalInfo.phone}</span>}
            {personalInfo.location&&<span className="break-words">{personalInfo.location}</span>}
            {personalInfo.linkedin&&<ContactLink url={personalInfo.linkedin} className="break-all" tone="dark" />}
            {personalInfo.github&&<ContactLink url={personalInfo.github} className="break-all" tone="dark" />}
            {personalInfo.leetcode&&<ContactLink url={personalInfo.leetcode} className="break-all" tone="dark" />}
            {personalInfo.portfolio&&<ContactLink url={personalInfo.portfolio} className="break-all" tone="dark" />}
          </div>
        </div>
      )}
      <div className="px-8 pb-2">
        {activeSections.filter((s)=>s.key!=='basics').map((sec)=>renderSection(sec))}
      </div>
    </div>
  );
};

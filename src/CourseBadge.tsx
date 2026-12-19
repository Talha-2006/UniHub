import {
  Atom, BookOpen, Brain, BriefcaseBusiness, Calculator, Check, CodeXml, Dna,
  Dumbbell, FlaskConical, Globe, GraduationCap, Landmark, Languages, Music,
  Palette, PenTool, Pipette, type LucideIcon,
} from 'lucide-react'
import { courseIcons, type Course, type CourseIcon } from './assignments'

const icons: Record<CourseIcon, LucideIcon> = {
  Book: BookOpen, Calculator, Code: CodeXml, Flask: FlaskConical, Atom, Globe,
  Pen: PenTool, Palette, Music, Languages, History: Landmark, Business: BriefcaseBusiness,
  Brain, Biology: Dna, Sports: Dumbbell, Graduation: GraduationCap,
}

const colors = {
  Blue: '#2563eb', Teal: '#0d9488', Purple: '#8050ca', Orange: '#e86c1e',
  Rose: '#dc3564', Green: '#319047', Sky: '#0284b8', Gold: '#edb024', Slate: '#536179',
}

export function courseStyle(course?: Course) {
  return { color: course?.color ?? colors.Blue, icon: course?.icon ?? courseIcons[0] }
}

// Pick the more legible foreground even for very light custom colors.
function foreground(color: string) {
  const [r, g, b] = [1, 3, 5].map(start => {
    const v = parseInt(color.slice(start, start + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000' : '#fff'
}

type Style = ReturnType<typeof courseStyle>

export function CourseBadge({ color = colors.Blue, icon = 'Book' }: Partial<Style>) {
  const Icon = icons[icon]
  return <i className="course-badge" aria-hidden="true" data-icon={icon}
    style={{ backgroundColor: color, color: foreground(color) }}><Icon /></i>
}

export function StylePicker({ value, change }: { value: Style, change: (value: Style) => void }) {
  const { color, icon } = value
  return <>
    <fieldset>
      <legend>Color</legend>
      <div className="swatches">
        {Object.entries(colors).map(([name, hex]) => (
          <button key={name} type="button" title={name} aria-label={name} aria-pressed={hex === color}
            style={{ backgroundColor: hex, color: foreground(hex) }} onClick={() => change({ color: hex, icon })}>
            {hex === color && <Check />}
          </button>
        ))}
        <label title="Custom color" style={{ backgroundColor: color, color: foreground(color) }}>
          <Pipette />
          <input type="color" aria-label="Custom color" value={color}
            onChange={e => change({ color: e.target.value, icon })} />
        </label>
      </div>
    </fieldset>
    <fieldset>
      <legend>Icon</legend>
      <div className="course-icons">
        {courseIcons.map(name => {
          const Icon = icons[name]
          return <button key={name} type="button" title={name} aria-label={name} aria-pressed={name === icon}
            style={name === icon ? { backgroundColor: color, color: foreground(color) } : undefined}
            onClick={() => change({ color, icon: name })}><Icon /></button>
        })}
      </div>
    </fieldset>
  </>
}

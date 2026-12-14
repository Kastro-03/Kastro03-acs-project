import { createRoot } from 'react-dom/client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent as ReactPointer } from 'react'
import { ArrowDownToLine, ArrowLeftRight, ChevronDown, Circle, CircleHelp, FolderOpen, Grid3X3, ImagePlus, Maximize, Minus, Move, PaintBucket, Pencil, Pipette, Plus, Redo2, ScanLine, Square, Trash2, Undo2, Eraser, X, PencilLine, Check, Slash, FlipHorizontal2, FlipVertical2, ExternalLink, Cloud, Images } from 'lucide-react'
import { blank, fill, line, outline, paint, palettes, project, shift, sizes, sunset, template } from './art'
import type { Pixels, Point, Project, Size } from './art'
import './styles.css'

const tools = [
  { name: 'Pencil', key: 'B', icon: Pencil },
  { name: 'Eraser', key: 'E', icon: Eraser },
  { name: 'Fill', key: 'F', icon: PaintBucket },
  { name: 'Eyedropper', key: 'I', icon: Pipette },
  { name: 'Line', key: 'L', icon: Slash },
  { name: 'Rectangle', key: 'R', icon: Square },
  { name: 'Circle', key: 'C', icon: Circle },
  { name: 'Move', key: 'M', icon: Move },
] as const
type Tool = typeof tools[number]['name']
type Dialog = 'projects' | 'new' | 'export' | 'clear' | 'help' | 'rename' | 'delete'
type Snapshot = Pick<Project, 'pixels' | 'size'>
type Stroke = { start: Point; last: Point; base: Pixels; draft: Pixels; color: string; tool: Tool; pointer: number }
const storageKey = 'pixel-studio.projects.v1'
const templates = ['Mountain Dusk', 'Tiny Planet', 'Forest Mushroom']
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value))
const normalize = (hex: string) => /^#[0-9a-f]{6}$/i.test(hex) ? hex.toLowerCase() : null

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(storageKey) || 'null')
    if (raw?.projects?.length && raw.projects.some((p: Project) => p.id === raw.active)) return raw as {projects: Project[]; active: string}
  } catch { /* A fresh workspace is still usable when storage is unavailable. */ }
  const initial = project('Mountain Dusk', 32, sunset())
  return { projects: [initial], active: initial.id }
}

function Thumbnail({ pixels, size }: { pixels: Pixels; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => { if (canvas.current) paint(canvas.current, pixels, size) }, [pixels, size])
  return <canvas ref={canvas} aria-hidden="true" />
}

function App() {
  const [store, setStore] = useState(load)
  const current = store.projects.find(p => p.id === store.active)!
  const { size, pixels } = current
  const [tool, setTool] = useState<Tool>('Pencil')
  const [primary, setPrimary] = useState('#b197fc')
  const [secondary, setSecondary] = useState('#ffb47b')
  const [colorSlot, setColorSlot] = useState<'primary' | 'secondary'>('primary')
  const activeColor = colorSlot === 'primary' ? primary : secondary
  const [hex, setHex] = useState(activeColor.toUpperCase())
  const [palette, setPalette] = useState<keyof typeof palettes | 'Custom'>('Twilight')
  const [custom, setCustom] = useState<string[]>(() => {
    try { return JSON.parse(localStorage.getItem('pixel-studio.palette') || '[]') } catch { return [] }
  })
  const [recent, setRecent] = useState(['#b197fc','#ffb47b','#e15d82','#78b2b5','#f9d87a'])
  const [grid, setGrid] = useState(true)
  const [mirrorX, setMirrorX] = useState(false)
  const [mirrorY, setMirrorY] = useState(false)
  const [zoom, setZoom] = useState(100)
  const [baseSide, setBaseSide] = useState(480)
  const [hover, setHover] = useState<Point | null>(null)
  const [history, setHistory] = useState<{undo: Snapshot[]; redo: Snapshot[]}>({ undo: [], redo: [] })
  const [dialog, setDialog] = useState<Dialog | null>(null)
  const [name, setName] = useState('')
  const [newSize, setNewSize] = useState<Size>(32)
  const [scale, setScale] = useState(1)
  const [deleteId, setDeleteId] = useState('')
  const [notice, setNotice] = useState('')
  const [storageError, setStorageError] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const preview = useRef<HTMLCanvasElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const file = useRef<HTMLInputElement>(null)
  const stroke = useRef<Stroke | null>(null)
  const frame = useRef(0)
  const modal = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(store)); setStorageError(false) }
    catch { setStorageError(true) }
  }, [store])
  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3600)
    return () => window.clearTimeout(timer)
  }, [notice])
  useEffect(() => {
    const element = viewport.current!
    const observer = new ResizeObserver(() => {
      const available = Math.min(element.clientWidth - 94, element.clientHeight - 99, 620)
      setBaseSide(Math.max(128, Math.floor(available / 32) * 32))
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  useEffect(() => { setHex(activeColor.toUpperCase()) }, [activeColor])
  useEffect(() => {
    const element = modal.current!
    if (dialog && !element.open) element.showModal()
    if (!dialog && element.open) element.close()
  }, [dialog])
  useLayoutEffect(() => { render(pixels) }, [pixels, size])
  useEffect(() => () => cancelAnimationFrame(frame.current), [])

  function render(data: Pixels) {
    if (canvas.current && preview.current) {
      paint(canvas.current, data, size)
      paint(preview.current, data, size)
    }
  }
  function schedule() {
    if (frame.current) return
    frame.current = requestAnimationFrame(() => {
      frame.current = 0
      if (stroke.current) render(stroke.current.draft)
    })
  }
  function setArtwork(next: Snapshot) {
    setStore(previous => ({ ...previous, projects: previous.projects.map(p => p.id === current.id ? { ...p, ...next } : p) }))
  }
  function commit(next: Pixels, nextSize = size) {
    if (nextSize === size && next.every((value, index) => value === pixels[index])) return
    setHistory(previous => ({ undo: [...previous.undo.slice(-63), { pixels, size }], redo: [] }))
    setArtwork({ pixels: next, size: nextSize })
  }
  function undo() {
    if (!history.undo.length) return
    setArtwork(history.undo.at(-1)!); setHover(null)
    setHistory({ undo: history.undo.slice(0, -1), redo: [...history.redo, { pixels, size }] })
  }
  function redo() {
    if (!history.redo.length) return
    setArtwork(history.redo.at(-1)!); setHover(null)
    setHistory({ undo: [...history.undo, { pixels, size }], redo: history.redo.slice(0, -1) })
  }
  function select(color: string) {
    if (colorSlot === 'primary') setPrimary(color)
    else setSecondary(color)
    setHex(color.toUpperCase())
  }
  function useColor(color: string) {
    setRecent(previous => [color, ...previous.filter(c => c !== color)].slice(0, 8))
  }
  function swap() {
    setPrimary(secondary)
    setSecondary(primary)
  }
  function applyHex() {
    const input = hex.startsWith('#') ? hex : '#' + hex
    const color = normalize(input)
    if (color) select(color)
    else setHex(activeColor.toUpperCase())
  }
  function addColor() {
    const colors = [...new Set([...custom, activeColor])]
    setCustom(colors)
    try { localStorage.setItem('pixel-studio.palette', JSON.stringify(colors)) }
    catch { setNotice('Could not save the custom palette.') }
    setPalette('Custom')
  }
  function coordinates(event: ReactPointer<HTMLDivElement>) {
    const bounds = event.currentTarget.getBoundingClientRect()
    return {
      x: clamp(Math.floor((event.clientX - bounds.left) * size / bounds.width), size - 1),
      y: clamp(Math.floor((event.clientY - bounds.top) * size / bounds.height), size - 1),
    }
  }
  function reflected(x: number, y: number) {
    const points = [{ x, y }]
    if (mirrorX) points.push({ x: size - 1 - x, y })
    if (mirrorY) points.push({ x, y: size - 1 - y })
    if (mirrorX && mirrorY) points.push({ x: size - 1 - x, y: size - 1 - y })
    return points
  }
  function drawSegment(s: Stroke, end: Point) {
    const plot = (x: number, y: number) => {
      for (const p of reflected(x, y)) s.draft[p.y * size + p.x] = s.tool === 'Eraser' ? null : s.color
    }
    if (s.tool === 'Pencil' || s.tool === 'Eraser') line(s.last, end, plot)
    else if (s.tool === 'Move') s.draft = shift(s.base, size, end.x - s.start.x, end.y - s.start.y)
    else {
      s.draft = s.base.slice()
      if (s.tool === 'Line') line(s.start, end, plot)
      else outline(s.start, end, s.tool === 'Circle', plot)
    }
    s.last = end
    schedule()
  }
  function down(event: ReactPointer<HTMLDivElement>) {
    if (stroke.current || (event.button !== 0 && event.button !== 2)) return
    event.preventDefault()
    const point = coordinates(event)
    const color = event.button === 2 ? secondary : activeColor
    setHover(point)
    if (tool === 'Eyedropper') {
      const sampled = pixels[point.y * size + point.x]
      const rgb = sampled?.match(/^#[0-9a-f]{6}/i)?.[0]
      if (rgb) { select(rgb); useColor(rgb) }
      return
    }
    const draft = pixels.slice()
    if (tool === 'Fill') {
      for (const { x, y } of reflected(point.x, point.y)) fill(draft, size, { x, y }, color)
      commit(draft)
      useColor(color)
      return
    }
    const next = { start: point, last: point, base: pixels, draft, color, tool, pointer: event.pointerId }
    stroke.current = next
    event.currentTarget.setPointerCapture(event.pointerId)
    drawSegment(next, point)
  }
  function move(event: ReactPointer<HTMLDivElement>) {
    const point = coordinates(event)
    setHover(previous => previous?.x === point.x && previous.y === point.y ? previous : point)
    const active = stroke.current
    if (active && event.pointerId === active.pointer && (point.x !== active.last.x || point.y !== active.last.y)) drawSegment(active, point)
  }
  function finish(event: ReactPointer<HTMLDivElement>, cancel = false) {
    const active = stroke.current
    if (!active || event.pointerId !== active.pointer) return
    if (!cancel) {
      const end = coordinates(event)
      if (end.x !== active.last.x || end.y !== active.last.y) drawSegment(active, end)
    }
    stroke.current = null
    if (cancel) render(pixels)
    else {
      render(active.draft)
      commit(active.draft)
      if (active.tool !== 'Move' && active.tool !== 'Eraser') useColor(active.color)
    }
  }

  function resetProjectView() {
    setHistory({ undo: [], redo: [] })
    setZoom(100)
    setHover(null)
    setDialog(null)
  }
  function openProject(id: string) {
    if (id !== current.id) {
      setStore(previous => ({ ...previous, active: id }))
      resetProjectView()
    } else setDialog(null)
  }
  function addProject(next: Project) {
    setStore(previous => ({ projects: [...previous.projects, next], active: next.id }))
    resetProjectView()
  }
  function deleteProject() {
    const remaining = store.projects.filter(p => p.id !== deleteId)
    if (!remaining.length) remaining.push(project('Untitled', 32))
    const switched = deleteId === current.id
    setStore({ projects: remaining, active: switched ? remaining[0].id : current.id })
    if (switched) resetProjectView()
    setDialog('projects')
  }
  function showNew() { setName(''); setNewSize(32); setDialog('new') }
  function showRename() { setName(current.name); setDialog('rename') }
  function resize(next: Size) {
    if (size === next) return
    const resized = blank(next)
    const offset = Math.floor((next - size) / 2)
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const nx = x + offset, ny = y + offset
      if (nx >= 0 && ny >= 0 && nx < next && ny < next) resized[ny * next + nx] = pixels[y * size + x]
    }
    commit(resized, next)
    setHover(null)
    setNotice('Canvas resized')
  }
  async function importPng(imageFile: File) {
    try {
      const image = await createImageBitmap(imageFile)
      const nextSize = sizes.find(value => value >= Math.max(image.width, image.height)) ?? 128
      const buffer = document.createElement('canvas')
      buffer.width = buffer.height = nextSize
      const context = buffer.getContext('2d')!
      const factor = Math.min(1, nextSize / Math.max(image.width, image.height))
      const width = Math.max(1, Math.round(image.width * factor)), height = Math.max(1, Math.round(image.height * factor))
      context.imageSmoothingEnabled = false
      context.drawImage(image, Math.floor((nextSize - width) / 2), Math.floor((nextSize - height) / 2), width, height)
      image.close()
      const { data } = context.getImageData(0, 0, nextSize, nextSize)
      const next = blank(nextSize).map((_, i) => {
        if (!data[i * 4 + 3]) return null
        const count = data[i * 4 + 3] === 255 ? 3 : 4
        return '#' + Array.from(data.slice(i * 4, i * 4 + count), value => value.toString(16).padStart(2, '0')).join('')
      })
      addProject(project(imageFile.name.replace(/\.png$/i, '') || 'Imported image', nextSize, next))
      setNotice('PNG imported')
    } catch { setNotice('Could not open this PNG.') }
  }
  function exportPng() {
    const original = document.createElement('canvas')
    paint(original, pixels, size)
    const output = document.createElement('canvas')
    output.width = output.height = size * scale
    const context = output.getContext('2d')!
    context.imageSmoothingEnabled = false
    context.drawImage(original, 0, 0, output.width, output.height)
    output.toBlob(blob => {
      if (!blob) { setNotice('Could not export PNG.'); return }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = (current.name.replace(/[<>:"/\\|?*]/g, '-').trim() || 'pixel-art') + '.png'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('PNG exported')
    }, 'image/png')
    setDialog(null)
  }
  function changeZoom(delta: number) { setZoom(previous => Math.max(25, Math.min(400, previous + delta))) }

  useEffect(() => {
    function shortcuts(event: KeyboardEvent) {
      if (dialog || stroke.current || (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]'))) return
      const key = event.key.toLowerCase()
      if (event.ctrlKey || event.metaKey) {
        if (key === 'z') { event.preventDefault(); if (event.shiftKey) redo(); else undo() }
        if (key === 'y') { event.preventDefault(); redo() }
        if (key === 's') { event.preventDefault(); setNotice(storageError ? 'Browser storage unavailable.' : 'Project saved locally') }
        return
      }
      const match = tools.find(candidate => candidate.key.toLowerCase() === key)
      if (match) setTool(match.name)
      if (key === 'g') setGrid(previous => !previous)
      if (key === 'x') swap()
      if (key === '+' || key === '=') changeZoom(25)
      if (key === '-') changeZoom(-25)
      if (key === '?') setDialog('help')
    }
    window.addEventListener('keydown', shortcuts)
    return () => window.removeEventListener('keydown', shortcuts)
  })

  const side = Math.round(baseSide * zoom / 100)
  const swatches = palette === 'Custom' ? custom : palettes[palette]
  const titles: Record<Dialog, string> = { projects: 'Projects', new: 'New project', export: 'Export PNG', clear: 'Clear canvas?', help: 'Getting started', rename: 'Rename project', delete: 'Delete project?' }

  return <div className="app">
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark"><i/><i/><i/><i/></div>
        <span>Pixel<span>Studio</span></span>
      </div>
      <div className="top-divider"/>
      <button className="project-name" onClick={showRename} title="Rename project"><span>{current.name}</span><PencilLine size={13}/></button>
      <span className={'save-state' + (storageError ? ' error' : '')}><Cloud size={15}/><span>{storageError ? 'Storage unavailable' : 'Saved locally'}</span></span>
      <div className="top-actions flex items-center">
        <button className="button quiet" aria-label="Projects" onClick={() => setDialog('projects')}><FolderOpen size={16}/><span>Projects</span></button>
        <button className="button quiet" aria-label="New" onClick={showNew}><Plus size={17}/><span>New</span></button>
        <button className="button accent" onClick={() => { setScale(1); setDialog('export') }}><ArrowDownToLine size={17}/><span>Export PNG</span></button>
      </div>
    </header>

    <main className="workspace">
      <aside className="tools-panel" aria-label="Drawing tools">
        <h2>Tools</h2>
        <div className="tool-list">
          {tools.map(({ name: label, key, icon: Icon }) => <button key={label} className={'tool' + (tool === label ? ' active' : '')} title={label + ' (' + key + ')'} aria-pressed={tool === label} onClick={() => setTool(label)}><Icon size={18}/><span>{label}</span><kbd>{key}</kbd></button>)}
        </div>
        <div className="tool-bottom">
          <button className="tool" title="Import PNG" onClick={() => file.current?.click()}><ImagePlus size={18}/><span>Import PNG</span></button>
          <button className="tool" title="Getting started (?)" onClick={() => setDialog('help')}><CircleHelp size={18}/><span>Help</span></button>
        </div>
      </aside>

      <section className="editor" aria-label="Canvas editor">
        <div className="canvas-bar">
          <div className="canvas-title"><ScanLine size={17}/><span>Canvas</span><span className="canvas-size">{size} × {size}</span></div>
          <div className="canvas-actions">
            <button className="icon" title="Undo (Ctrl+Z)" aria-label="Undo" disabled={!history.undo.length} onClick={undo}><Undo2 size={18}/></button>
            <button className="icon" title="Redo (Ctrl+Shift+Z)" aria-label="Redo" disabled={!history.redo.length} onClick={redo}><Redo2 size={18}/></button>
            <span className="separator"/>
            <button className={'icon' + (grid ? ' selected' : '')} title="Toggle grid (G)" aria-label="Toggle grid" aria-pressed={grid} onClick={() => setGrid(!grid)}><Grid3X3 size={17}/></button>
            <button className="icon danger-hover" title="Clear canvas" aria-label="Clear canvas" onClick={() => setDialog('clear')}><Trash2 size={17}/></button>
          </div>
        </div>
        <div className="viewport" ref={viewport}>
          <div className="board">
            <div className="ruler-x"><span>0</span><span>{size / 4}</span><span>{size / 2}</span><span>{size * 3 / 4}</span><span>{size}</span></div>
            <div className="ruler-y"><span>0</span><span>{size / 4}</span><span>{size / 2}</span><span>{size * 3 / 4}</span><span>{size}</span></div>
            <div className={'drawing checker ' + (tool === 'Move' ? 'move-cursor' : '')} style={{ width: side, height: side }}
              role="img" aria-label={current.name + ', editable artwork'} onContextMenu={event => event.preventDefault()}
              onPointerDown={down} onPointerMove={move} onPointerUp={event => finish(event)}
              onPointerCancel={event => finish(event, true)} onLostPointerCapture={event => finish(event, true)}
              onPointerLeave={() => setHover(null)}>
              <canvas ref={canvas} />
              {grid && <div className="grid-overlay" style={{ backgroundSize: (100 / size) + '% ' + (100 / size) + '%', opacity: Math.min(1, side / size / 5) }}/>}
              {mirrorX && <div className="axis vertical"/>}{mirrorY && <div className="axis horizontal"/>}
              {hover && reflected(hover.x, hover.y).map(({ x, y }) => <div key={x + ',' + y} className="cursor-pixel" style={{ left: 100 * x / size + '%', top: 100 * y / size + '%', width: 100 / size + '%', height: 100 / size + '%', backgroundColor: tool === 'Eraser' || tool === 'Move' || tool === 'Eyedropper' ? undefined : activeColor + '77' }}/>)}
            </div>
          </div>
        </div>
        <div className="statusbar">
          <div className="coordinates"><span className="status-dot"/><span>{tool}</span><span className="separator"/><span>X <b>{hover?.x ?? '–'}</b></span><span>Y <b>{hover?.y ?? '–'}</b></span></div>
          <div className="zoom">
            <button className="icon" aria-label="Zoom out" title="Zoom out" disabled={zoom === 25} onClick={() => changeZoom(-25)}><Minus size={16}/></button>
            <span>{zoom}%</span>
            <button className="icon" aria-label="Zoom in" title="Zoom in" disabled={zoom === 400} onClick={() => changeZoom(25)}><Plus size={16}/></button>
            <span className="separator"/>
            <button className="icon" aria-label="Fit canvas" title="Fit canvas" onClick={() => setZoom(100)}><Maximize size={15}/></button>
          </div>
        </div>
      </section>

      <aside className="inspector" aria-label="Color and canvas settings">
        <section className="panel preview-panel">
          <div className="panel-heading"><h2>Preview</h2><span className="live"><i/>Live</span></div>
          <div className="preview-frame"><div className="preview checker"><canvas ref={preview}/></div></div>
        </section>
        <section className="panel color-panel">
          <div className="panel-heading"><h2>Colors</h2></div>
          <div className="color-row">
            <div className="color-stack">
              <button className={'color-tile back ' + (colorSlot === 'secondary' ? 'current-color' : '')} style={{ background: secondary }} onClick={() => setColorSlot('secondary')} aria-label="Select secondary color" aria-pressed={colorSlot === 'secondary'}/>
              <button className={'color-tile front ' + (colorSlot === 'primary' ? 'current-color' : '')} style={{ background: primary }} onClick={() => setColorSlot('primary')} aria-label="Select primary color" aria-pressed={colorSlot === 'primary'}/>
            </div>
            <button className="icon" title="Swap colors (X)" aria-label="Swap colors" onClick={swap}><ArrowLeftRight size={16}/></button>
            <div className="hex"><input type="color" aria-label="Color picker" value={activeColor} onChange={event => select(event.target.value)}/><input aria-label="HEX color" value={hex} maxLength={7} onChange={event => setHex(event.target.value)} onBlur={applyHex} onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur() }}/></div>
          </div>
          <div className="palette-label"><label htmlFor="palette">Palette</label><button className="icon" title="Add color to custom palette" aria-label="Add color to custom palette" onClick={addColor}><Plus size={16}/></button></div>
          <div className="select-wrap"><select id="palette" value={palette} onChange={event => setPalette(event.target.value as typeof palette)}>{[...Object.keys(palettes), 'Custom'].map(value => <option key={value}>{value}</option>)}</select><ChevronDown size={14}/></div>
          <div className="swatches">
            {swatches.map(color => <button key={color} title={color.toUpperCase()} aria-label={'Select ' + color} aria-pressed={activeColor === color} className={activeColor === color ? 'chosen' : ''} style={{ background: color }} onClick={() => select(color)}/>)}
            {swatches.length === 0 && <span className="empty-palette">Use + to add your first color.</span>}
          </div>
          <div className="recent-label">Recent</div>
          <div className="recent">{recent.map(color => <button key={color} title={color.toUpperCase()} aria-label={'Recent ' + color} style={{ background: color }} onClick={() => select(color)}/>)}</div>
        </section>
        <section className="panel settings-panel">
          <div className="panel-heading"><h2>Canvas settings</h2></div>
          <div className="setting"><label htmlFor="canvas-size">Size</label><div className="select-wrap"><select id="canvas-size" value={size} onChange={event => resize(Number(event.target.value) as Size)}>{sizes.map(value => <option key={value} value={value}>{value} × {value}</option>)}</select><ChevronDown size={14}/></div></div>
          <div className="setting"><span>Symmetry</span><div className="symmetry">
            <button className={'icon' + (mirrorX ? ' selected' : '')} title="Mirror horizontally" aria-label="Mirror horizontally" aria-pressed={mirrorX} onClick={() => setMirrorX(!mirrorX)}><FlipHorizontal2 size={16}/></button>
            <button className={'icon' + (mirrorY ? ' selected' : '')} title="Mirror vertically" aria-label="Mirror vertically" aria-pressed={mirrorY} onClick={() => setMirrorY(!mirrorY)}><FlipVertical2 size={16}/></button>
          </div></div>
        </section>
      </aside>
    </main>

    <input type="file" ref={file} accept=".png,image/png" hidden onChange={event => {
      const selected = event.target.files?.[0]
      if (selected) void importPng(selected)
      event.target.value = ''
    }}/>
    <dialog ref={modal} onCancel={() => setDialog(null)} onClick={event => { if (event.target === event.currentTarget) setDialog(null) }}>
      {dialog && <div className="modal-body">
        <div className="modal-title"><h2>{titles[dialog]}</h2><button className="icon" aria-label="Close dialog" onClick={() => setDialog(null)}><X size={19}/></button></div>
        {dialog === 'projects' && <>
          <div className="project-list">
            {store.projects.map(p => <div className="project-item" key={p.id}>
              <button className="project-open" onClick={() => openProject(p.id)}><div className="project-thumb checker"><Thumbnail size={p.size} pixels={p.pixels}/></div><div><strong>{p.name}</strong><small>{p.size} × {p.size}</small></div>{p.id === current.id ? <Check size={16}/> : <ExternalLink size={15}/>}</button>
              <button className="icon danger-hover" aria-label={'Delete ' + p.name} onClick={() => { setDeleteId(p.id); setDialog('delete') }}><Trash2 size={16}/></button>
            </div>)}
          </div>
          <div className="modal-actions"><button className="button quiet" onClick={() => file.current?.click()}><ImagePlus size={16}/> Import PNG</button><button className="button accent" onClick={showNew}><Plus size={16}/> New project</button></div>
        </>}
        {dialog === 'new' && <form onSubmit={event => { event.preventDefault(); addProject(project(name.trim() || 'Untitled', newSize)) }}>
          <label className="field">Project name<input autoFocus placeholder="Untitled" value={name} maxLength={60} onChange={event => setName(event.target.value)}/></label>
          <label className="field">Canvas size<select value={newSize} onChange={event => setNewSize(Number(event.target.value) as Size)}>{sizes.map(value => <option key={value} value={value}>{value} × {value}</option>)}</select></label>
          <div className="template-label"><Images size={15}/> Start from a template</div>
          <div className="templates">{templates.map(kind => <button type="button" key={kind} onClick={() => addProject(project(name.trim() || kind, 32, template(kind)))}><div className="checker"><Thumbnail pixels={template(kind)} size={32}/></div>{kind}</button>)}</div>
          <div className="modal-actions"><button className="button accent" type="submit"><Plus size={17}/> Create project</button></div>
        </form>}
        {dialog === 'rename' && <form onSubmit={event => {
          event.preventDefault()
          setStore(previous => ({ ...previous, projects: previous.projects.map(p => p.id === current.id ? { ...p, name: name.trim() || 'Untitled' } : p) }))
          setDialog(null)
        }}><label className="field">Project name<input autoFocus value={name} maxLength={60} onChange={event => setName(event.target.value)}/></label><div className="modal-actions"><button className="button accent" type="submit">Save name</button></div></form>}
        {dialog === 'export' && <>
          <label className="field">Resolution<select value={scale} onChange={event => setScale(Number(event.target.value))}>{[1, 2, 4, 8, 16].map(value => <option key={value} value={value}>{value}× · {size * value} × {size * value} px{value === 1 ? ' (original)' : ''}</option>)}</select></label>
          <p className="modal-copy">Transparent pixels stay transparent. Enlarged exports keep crisp edges.</p>
          <div className="modal-actions"><button className="button accent" onClick={exportPng}><ArrowDownToLine size={17}/> Download PNG</button></div>
        </>}
        {dialog === 'help' && <>
          <p className="modal-copy">Choose a tool and a color, then draw on the canvas. Right-click to draw with the secondary color. Hold and drag to draw shapes or move the artwork.</p>
          <div className="shortcut-list">{tools.map(({ name: label, key }) => <div key={key}>{label}<kbd>{key}</kbd></div>)}<div>Swap colors<kbd>X</kbd></div><div>Toggle grid<kbd>G</kbd></div><div>Undo<kbd>Ctrl/⌘ Z</kbd></div><div>Redo<kbd>Ctrl/⌘ Shift Z</kbd></div></div>
          <p className="modal-copy">Projects save automatically in this browser. Open New for templates or download your artwork with Export PNG.</p>
        </>}
        {(dialog === 'clear' || dialog === 'delete') && <>
          <p className="modal-copy">{dialog === 'clear' ? 'This removes every pixel from the canvas. You can undo this action.' : '“' + (store.projects.find(p => p.id === deleteId)?.name ?? '') + '” will be permanently removed from this browser.'}</p>
          <div className="modal-actions"><button className="button quiet" onClick={() => setDialog(dialog === 'delete' ? 'projects' : null)}>Cancel</button><button className="button destructive" onClick={() => {
            if (dialog === 'delete') deleteProject()
            else { commit(blank(size)); setDialog(null) }
          }}>{dialog === 'clear' ? 'Clear canvas' : 'Delete project'}</button></div>
        </>}
      </div>}
    </dialog>
    {notice && <div className="toast" role="status">{notice}</div>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App />)




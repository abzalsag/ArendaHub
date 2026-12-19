import { l } from './market'
import { t } from './translate'
import { useRef, useState, useEffect } from 'react'
import { X, RotateCcw } from 'lucide-react'

function animate(canvas: HTMLCanvasElement) {
  const c = canvas.getContext('2d')!
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const begin = performance.now()
  const { sin, cos, PI } = Math
  const particles = Array.from({ length: 115 }, () => [
    Math.random() * PI * 2,
    90 + Math.random() * 240,
    Math.random() * 3,
  ])
  let frame = 0
  function draw(time: number) {
    const t = reduced ? 2 : (time - begin) / 1000
    const open = Math.min(1, Math.max(0, (t - 0.48) / 0.66))
    const f = 1 - (1 - open) ** 3
    c.setTransform(2, 0, 0, 2, 450, 430)
    c.clearRect(-225, -215, 450, 430)
    const glow = c.createRadialGradient(0, 0, 0, 0, 0, 224)
    glow.addColorStop(0, '#fffbdc')
    glow.addColorStop(1, '#ffb32d00')
    c.globalAlpha = f * 0.65
    c.fillStyle = glow
    c.fillRect(-225, -215, 450, 430)
    for (let i = 0; i < 26; i++) {
      c.rotate(PI / 13)
      for (let j = 0; j < 6; j++) {
        const y = 95 + ((j * 27 + t * 42) % 162)
        c.fillStyle = '#fff4cc55'
        c.beginPath()
        c.ellipse(0, y, 3, y * 0.044, 0, 0, 7)
        c.fill()
      }
    }
    c.globalAlpha = 1
    c.fillStyle = '#80160566'
    c.beginPath()
    c.ellipse(0, 118, 102 + 54 * f, 15, 0, 0, 7)
    c.fill()
    const peel = c.createRadialGradient(-43, -47, 6, 0, 5, 117)
    peel.addColorStop(0, '#ffdc65')
    peel.addColorStop(0.48, '#ff9114')
    peel.addColorStop(0.86, '#ee5304')
    peel.addColorStop(1, '#95310c')
    function shell(side: number, back: boolean) {
      c.save()
      c.scale(side, 1)
      c.translate(0, 107)
      c.rotate(f * (back ? 0.58 : 1.16))
      c.translate(0, -107)
      c.beginPath()
      c.moveTo(0, 106)
      c.bezierCurveTo(149, 111, 153, -95, 0, -95)
      for (let j = 0; j <= 20; j++)
        c.lineTo((j % 2 ? 5 : -1) * side, -95 + j * 10)
      c.closePath()
      c.clip()
      c.fillStyle = peel
      c.fillRect(-10, -110, 145, 230)
      for (let k = 0; k < 570; k++) {
        c.fillStyle = k % 2 ? '#ffde883d' : '#9e3a1329'
        c.fillRect((k * 67.21) % 116, ((k * 31.57) % 208) - 97, 1.4, 1.7)
      }
      if (f) {
        c.fillStyle = '#fff2ce'
        c.beginPath()
        c.ellipse(0, 1, 70 * f, 104, 0, 0, 7)
        c.fill()
      }
      c.restore()
    }
    shell(-1, true)
    shell(1, true)
    if (f) {
      c.save()
      c.translate(0, 33 - 52 * f)
      c.scale(f, f)
      c.beginPath()
      c.arc(0, 0, 91, 0, 7)
      c.fillStyle = '#282636'
      c.fill()
      // Project a rotating grid of mirrored facets onto a sphere.
      for (let j = -10; j < 10; j++) {
        for (let i = 0; i < 40; i++) {
          const a = (i * PI) / 20 + t * 1.32,
            b = (j * PI) / 20
          if (cos(a + 0.078) < 0) continue
          const light =
            43 +
            28 * cos(a + 1) * cos(b + 1) +
            23 * sin(i * 41 + j * 16) +
            30 * Math.cos(a * 4 + t) * cos(b * 3)
          c.fillStyle = 'hsl(' + (j > 5 ? 30 : 225) + ' 15% ' + light + '%)'
          c.beginPath()
          for (const [u, v] of [
            [0, 0],
            [1, 0],
            [1, 1],
            [0, 1],
          ]) {
            const lat = b + (v * PI) / 20
            c.lineTo(91 * sin(a + (u * PI) / 20) * cos(lat), 91 * sin(lat))
          }
          c.closePath()
          c.fill()
          c.strokeStyle = '#191d2b'
          c.lineWidth = 0.65
          c.stroke()
        }
      }
      c.restore()
    }
    shell(-1, false)
    shell(1, false)
    if (!f) {
      c.fillStyle = '#318134'
      c.beginPath()
      c.ellipse(25, -99, 33, 10, -0.35, 0, 7)
      c.fill()
      if (t > 0.2) {
        c.beginPath()
        c.moveTo(0, -95)
        for (let i = 0; i < (t - 0.2) * 70; i++)
          c.lineTo(5 * sin(i * 2), i * 10 - 95)
        c.strokeStyle = '#a53c05'
        c.lineWidth = 2
        c.stroke()
      }
    }
    if (f)
      particles.forEach(([angle, speed, delay], i) => {
        const age = t - 0.48 - delay * 0.18
        if (age < 0) return
        c.save()
        c.translate(
          sin(angle) * speed * (1 - Math.exp(-age * 1.7)),
          ((1300 + 85 * age * age - speed * age + cos(angle) * age * 100) %
            520) -
            260,
        )
        c.rotate(angle + age * 6)
        c.fillStyle = ['#fff', '#ffdb56', '#cde6ff'][i % 3]
        c.fillRect(-3, -5, 6 * cos(age * 7), 11)
        c.restore()
      })
    if (!reduced && t < 6) frame = requestAnimationFrame(draw)
  }
  frame = requestAnimationFrame(draw)
  return () => cancelAnimationFrame(frame)
}

// Orthographic rendering of a lobed, flattened citrus surface with peel bump mapping.
function Citrus({seed}:{seed:number}){
  const surface=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const ctx=surface.current!.getContext('2d')!
    const pixels=ctx.createImageData(200,210)
    const height=(x:number,y:number)=>{
      const z=Math.sqrt(Math.max(0,1-x*x-y*y))
      const a=Math.atan2(x,z)
      return z*(1+.013*Math.cos(10*a+seed))-.12*Math.exp(-20*(x*x+(y+.86)**2))
    }
    for(let j=0;j<210;j++) for(let i=0;i<200;i++){
      const x=(i-100)/94, y=(j-123)/82
      if(x*x+y*y>=1)continue
      const rough=Math.sin((i*13+j*137+seed)*22.93)*.09
      const nx=(height(x-.005,y)-height(x+.005,y))*100+rough
      const ny=(height(x,y-.005)-height(x,y+.005))*115+rough
      const len=Math.hypot(nx,ny,1)
      const diffuse=Math.max(0,(-.45*nx-.66*ny+.61)/len)
      const highlight=Math.pow(Math.max(0,(-.26*nx-.38*ny+.887)/len),34)
      const k=4*(j*200+i)
      pixels.data[k]=192+100*diffuse+rough*100
      pixels.data[k+1]=52+112*diffuse+73*highlight+rough*125
      pixels.data[k+2]=4+16*diffuse+140*highlight
      pixels.data[k+3]=255
    }
    ctx.putImageData(pixels,0,0)
    ctx.save()
    ctx.translate(100,53)
    ctx.scale(seed===1?-1:1,1)
    ctx.fillStyle='#665122'
    ctx.fillRect(-4,-18,8,18)
    const leaf=ctx.createLinearGradient(30,-45,43,-4)
    leaf.addColorStop(0,'#d7f888')
    leaf.addColorStop(.45,'#62a82b')
    leaf.addColorStop(1,'#174416')
    ctx.fillStyle=leaf
    ctx.beginPath()
    ctx.moveTo(0,-8)
    ctx.bezierCurveTo(8,-45,53,-49,82,-42)
    ctx.bezierCurveTo(67,-8,30,4,0,-8)
    ctx.fill()
    ctx.strokeStyle='#def39988'
    ctx.lineWidth=2
    ctx.beginPath()
    ctx.moveTo(0,-8)
    ctx.quadraticCurveTo(33,-28,66,-37)
    ctx.stroke()
    ctx.restore()
  },[seed])
  return <canvas ref={surface} width="200" height="210" aria-hidden="true"/>
}

export default function Mandarin() {
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [run, start] = useState(0)
  useEffect(() => {
    if (run && canvas.current) return animate(canvas.current)
  }, [run])
  return (
    <>
      <div className="citrus-cluster">
      {[0,1,2].map(i => (
        <button
          key={i}
          aria-label={l('Открыть мандарин','Мандаринді ашу','Open mandarin') + ' ' + (i+1)}
          className={'fruit fruit' + i}
          onClick={() => {
            dialog.current?.showModal()
            start(1)
          }}
        >
          <Citrus seed={i}/>
        </button>
      ))}
      </div>
      <dialog
        className="party"
        ref={dialog}
        onClose={() => start(0)}
        aria-label="Новогодний сюрприз"
      >
        <button
          className="absolute top-4 right-4 z-10"
          aria-label={t('Закрыть')}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <span>ARENDA HUB · 2027</span>
        <h2>{t('С Новым годом!')}</h2>
        <canvas ref={canvas} width="900" height="860" />
        <button
          className="mx-auto flex gap-2 items-center"
          onClick={() => start((n) => n + 1)}
        >
          <RotateCcw size={17} />
          {t('Повторить')}{' '}
        </button>
      </dialog>
    </>
  )
}

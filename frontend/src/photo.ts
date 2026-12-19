export async function preparePhoto(file: File) {
  const img = new Image()
  img.src = URL.createObjectURL(file)
  try {
    await img.decode()
    const scale = Math.min(1, 1920 / Math.max(img.width, img.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(img.width * scale))
    canvas.height = Math.max(1, Math.round(img.height * scale))
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.86))
    if (!blob || blob.size > 5 * 1024 * 1024) throw Error()
    return new File([blob], 'photo.jpg', { type: 'image/jpeg' })
  } catch {
    throw Error('Не удалось обработать фото. Выберите другой снимок.')
  } finally {
    URL.revokeObjectURL(img.src)
  }
}


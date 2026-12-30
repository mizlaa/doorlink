/**
 * Sends one file to the one-time storage address the server handed out,
 * reporting progress. XMLHttpRequest because fetch still can't say how much
 * of an upload has gone.
 */
export function sendFile(url: string, file: File, contentType: string, onProgress: (fraction: number) => void): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest()
    request.open('PUT', url)
    request.setRequestHeader('content-type', contentType)
    request.setRequestHeader('cache-control', 'private, max-age=0, no-store')
    request.setRequestHeader('x-upsert', 'false')
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded / event.total)
    }
    request.onload = () => resolve(request.status >= 200 && request.status < 300)
    request.onerror = request.onabort = request.ontimeout = () => resolve(false)
    request.send(file)
  })
}

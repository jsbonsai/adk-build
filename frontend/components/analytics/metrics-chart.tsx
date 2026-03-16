"use client"

import { useEffect, useRef } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"

interface DataPoint {
  time: string
  value: number
}

interface MetricsChartProps {
  title: string
  description?: string
  data: DataPoint[]
  color?: string
  height?: number
}

export function MetricsChart({ 
  title, 
  description, 
  data, 
  color = "#3b82f6",
  height = 200 
}: MetricsChartProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    // Set canvas size
    const rect = canvas.getBoundingClientRect()
    canvas.width = rect.width * window.devicePixelRatio
    canvas.height = height * window.devicePixelRatio
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio)

    // Clear canvas
    ctx.clearRect(0, 0, rect.width, height)

    if (data.length === 0) return

    // Calculate scales
    const padding = 40
    const chartWidth = rect.width - padding * 2
    const chartHeight = height - padding * 2

    const minValue = Math.min(...data.map(d => d.value))
    const maxValue = Math.max(...data.map(d => d.value))
    const valueRange = maxValue - minValue || 1

    // Draw grid lines
    ctx.strokeStyle = 'rgba(156, 163, 175, 0.2)'
    ctx.lineWidth = 1
    for (let i = 0; i <= 4; i++) {
      const y = padding + (chartHeight * i) / 4
      ctx.beginPath()
      ctx.moveTo(padding, y)
      ctx.lineTo(rect.width - padding, y)
      ctx.stroke()
    }

    // Draw line
    ctx.strokeStyle = color
    ctx.lineWidth = 2
    ctx.beginPath()

    data.forEach((point, index) => {
      const x = padding + (chartWidth * index) / (data.length - 1)
      const y = padding + chartHeight - ((point.value - minValue) / valueRange) * chartHeight

      if (index === 0) {
        ctx.moveTo(x, y)
      } else {
        ctx.lineTo(x, y)
      }
    })

    ctx.stroke()

    // Draw gradient fill
    const gradient = ctx.createLinearGradient(0, padding, 0, height - padding)
    gradient.addColorStop(0, color + '40')
    gradient.addColorStop(1, color + '00')

    ctx.fillStyle = gradient
    ctx.beginPath()
    ctx.moveTo(padding, padding + chartHeight)

    data.forEach((point, index) => {
      const x = padding + (chartWidth * index) / (data.length - 1)
      const y = padding + chartHeight - ((point.value - minValue) / valueRange) * chartHeight
      ctx.lineTo(x, y)
    })

    ctx.lineTo(rect.width - padding, padding + chartHeight)
    ctx.closePath()
    ctx.fill()

    // Draw points
    ctx.fillStyle = color
    data.forEach((point, index) => {
      const x = padding + (chartWidth * index) / (data.length - 1)
      const y = padding + chartHeight - ((point.value - minValue) / valueRange) * chartHeight

      ctx.beginPath()
      ctx.arc(x, y, 3, 0, Math.PI * 2)
      ctx.fill()
    })

    // Draw labels
    ctx.fillStyle = 'rgba(156, 163, 175, 0.8)'
    ctx.font = '12px sans-serif'
    ctx.textAlign = 'right'
    ctx.textBaseline = 'middle'

    // Y-axis labels
    for (let i = 0; i <= 4; i++) {
      const value = minValue + (valueRange * (4 - i)) / 4
      const y = padding + (chartHeight * i) / 4
      ctx.fillText(value.toFixed(0), padding - 10, y)
    }

    // X-axis labels
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    const labelInterval = Math.ceil(data.length / 6)
    data.forEach((point, index) => {
      if (index % labelInterval === 0 || index === data.length - 1) {
        const x = padding + (chartWidth * index) / (data.length - 1)
        const time = new Date(point.time)
        const label = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        ctx.fillText(label, x, height - padding + 10)
      }
    })
  }, [data, color, height])

  return (
    <Card className="glass">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        <canvas
          ref={canvasRef}
          className="w-full"
          style={{ height: `${height}px` }}
        />
      </CardContent>
    </Card>
  )
}
var STATUS_PALETTE = {
  cold: {
    pillBg: "#e3f4e6",
    pillText: "#216b39",
    boxBg: "#eef8ef",
    bar: "#3f8f5a",
    label: "#2c6d42"
  },
  avoidCold: {
    pillBg: "#fff0e2",
    pillText: "#b85314",
    boxBg: "#fff4ea",
    bar: "#d96b27",
    label: "#a84d14"
  },
  roomTemp: {
    pillBg: "#fbf3df",
    pillText: "#966412",
    boxBg: "#fdf7e9",
    bar: "#c98a1b",
    label: "#8c5d11"
  },
  flexible: {
    pillBg: "#e3f4f2",
    pillText: "#1f6c66",
    boxBg: "#eef8f7",
    bar: "#2c8a82",
    label: "#1f6c66"
  },
  freeze: {
    pillBg: "#e6f2fc",
    pillText: "#1d5d9b",
    boxBg: "#eef5fc",
    bar: "#2b75bd",
    label: "#1d5d9b"
  },
  default: {
    pillBg: "#eef2ec",
    pillText: "#4b5d4e",
    boxBg: "#f4f7f2",
    bar: "#3f8f5a",
    label: "#4b5d4e"
  }
}

function getStatusColors(type) {
  return STATUS_PALETTE[type] || STATUS_PALETTE.default
}

function drawRoundRect(ctx, x, y, w, h, r) {
  var radius = Math.min(r, w / 2, h / 2)

  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.arcTo(x + w, y, x + w, y + radius, radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.arcTo(x + w, y + h, x + w - radius, y + h, radius)
  ctx.lineTo(x + radius, y + h)
  ctx.arcTo(x, y + h, x, y + h - radius, radius)
  ctx.lineTo(x, y + radius)
  ctx.arcTo(x, y, x + radius, y, radius)
  ctx.closePath()
}

function drawLeftRoundedBar(ctx, x, y, w, h, r) {
  var radius = Math.min(r, w / 2, h / 2)

  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w, y)
  ctx.lineTo(x + w, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.arcTo(x, y + h, x, y + h - radius, radius)
  ctx.lineTo(x, y + radius)
  ctx.arcTo(x, y, x + radius, y, radius)
  ctx.closePath()
}

function wrapText(ctx, text, maxWidth, maxLines) {
  var source = String(text || "").trim()
  var chars
  var lines = []
  var current = ""
  var i
  var ch
  var testLine
  var lastLine

  if (!source) {
    return []
  }

  chars = source.split("")

  for (i = 0; i < chars.length; i += 1) {
    ch = chars[i]

    if (ch === "\n") {
      lines.push(current)
      current = ""
      if (maxLines && lines.length >= maxLines) {
        break
      }
      continue
    }

    testLine = current + ch
    if (ctx.measureText(testLine).width > maxWidth && current) {
      lines.push(current)
      if (maxLines && lines.length >= maxLines) {
        lastLine = lines[maxLines - 1]
        while (lastLine.length > 0 && ctx.measureText(lastLine + "…").width > maxWidth) {
          lastLine = lastLine.slice(0, -1)
        }
        lines[maxLines - 1] = lastLine + "…"
        return lines
      }
      current = ch
    } else {
      current = testLine
    }
  }

  if (current && (!maxLines || lines.length < maxLines)) {
    lines.push(current)
  }

  return lines
}

function getCanvasNode(pageInstance, selector) {
  return new Promise(function (resolve, reject) {
    wx.createSelectorQuery()
      .in(pageInstance)
      .select(selector)
      .fields({ node: true, size: true })
      .exec(function (res) {
        if (!res || !res[0] || !res[0].node) {
          reject(new Error("Canvas 2D node not found"))
          return
        }

        resolve(res[0].node)
      })
  })
}

function loadCanvasImage(canvas, src) {
  return new Promise(function (resolve) {
    if (!src) {
      resolve(null)
      return
    }

    var img = canvas.createImage()
    var settled = false

    function done(result) {
      if (settled) {
        return
      }
      settled = true
      resolve(result)
    }

    img.onload = function () {
      done(img)
    }
    img.onerror = function () {
      done(null)
    }
    img.src = src
  })
}

function drawLines(ctx, lines, x, y, lineHeight) {
  for (var i = 0; i < lines.length; i += 1) {
    ctx.fillText(lines[i], x, y + i * lineHeight)
  }
}

function chooseTitleFontSize(ctx, title, maxWidth) {
  var sizes = [50, 44, 38, 34]
  var i

  for (i = 0; i < sizes.length; i += 1) {
    ctx.font = "bold " + sizes[i] + "px sans-serif"
    if (ctx.measureText(title).width <= maxWidth) {
      return sizes[i]
    }
  }

  return 32
}

function generateFoodPoster(pageInstance, payload) {
  var food = payload && payload.food
  var categoryName = (payload && payload.categoryName) || "食材保存"
  var fridgeStatus = (payload && payload.fridgeStatus) || { type: "default", label: "查看保存建议" }
  var fridgeAdvice = String((payload && payload.fridgeAdvice) || (food && food.fridgeAdvice) || (food && food.summary) || "").trim()
  var qrCodePath = (payload && payload.qrCodePath) || "/assets/qrcode.png"

  if (!food || !food.name) {
    return Promise.reject(new Error("Missing food data"))
  }

  return getCanvasNode(pageInstance, "#posterCanvas").then(function (canvas) {
    var ctx = canvas.getContext("2d")
    var dpr = 2
    var W = 750
    var outerPad = 36
    var cardX = outerPad
    var cardY = outerPad
    var cardW = W - outerPad * 2
    var innerPad = 40
    var contentX = cardX + innerPad
    var contentW = cardW - innerPad * 2
    var colors = getStatusColors(fridgeStatus.type)

    // Pre-measure wrapped lines before sizing the canvas
    var adviceFont = "bold 28px sans-serif"
    var adviceLineH = 42
    ctx.font = adviceFont
    var adviceLines = wrapText(ctx, fridgeAdvice || "请参考下方保存方式与时限建议。", contentW - 56, 4)

    var shelfGap = 20
    var shelfColW = (contentW - shelfGap) / 2
    var shelfFont = "bold 26px sans-serif"
    var shelfLineH = 38
    ctx.font = shelfFont
    var roomText = String(food.roomTempShelfLife || "见详情说明").trim()
    var coldText = String(food.coldShelfLife || "见详情说明").trim()
    var roomLines = wrapText(ctx, roomText, shelfColW - 40, 2)
    var coldLines = wrapText(ctx, coldText, shelfColW - 40, 2)
    var shelfMaxLines = Math.max(roomLines.length, coldLines.length, 1)
    var shelfBoxH = 22 + 28 + 10 + shelfMaxLines * shelfLineH + 20

    var storageFont = "25px sans-serif"
    var storageLineH = 39
    ctx.font = storageFont
    var storageText = String(food.storageMethod || "").trim()
    var storageLines = storageText ? wrapText(ctx, storageText, contentW - 44, 3) : []

    var adviceBoxH = 24 + 28 + 12 + adviceLines.length * adviceLineH + 22
    var storageBoxH = storageLines.length ? (22 + 28 + 10 + storageLines.length * storageLineH + 22) : 0

    // Compute exact vertical flow inside card
    var cardContentH = 0
    cardContentH += 36 // top padding
    cardContentH += 34 // brand bar
    cardContentH += 22 // gap to divider
    cardContentH += 28 // gap after divider to title
    cardContentH += 66 // title + status pill row
    cardContentH += 26 // gap to advice box
    cardContentH += adviceBoxH
    cardContentH += 24 // gap to shelf life
    cardContentH += shelfBoxH
    if (storageBoxH > 0) {
      cardContentH += 22 // gap to storage box
      cardContentH += storageBoxH
    }
    cardContentH += 38 // gap to dashed line
    cardContentH += 2 // dashed line
    cardContentH += 34 // gap to QR area
    cardContentH += 156 // QR height
    cardContentH += 42 // bottom card padding

    var posterH = Math.max(980, cardY + cardContentH + outerPad)
    var finalCardH = posterH - outerPad * 2

    canvas.width = W * dpr
    canvas.height = posterH * dpr
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.textBaseline = "top"

    return loadCanvasImage(canvas, qrCodePath).then(function (qrImg) {
      var y

      // Outer background
      ctx.fillStyle = "#f7fbf4"
      ctx.fillRect(0, 0, W, posterH)

      // Subtle decorative circles
      ctx.fillStyle = "rgba(63, 143, 90, 0.06)"
      ctx.beginPath()
      ctx.arc(W - 40, 50, 120, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(30, posterH - 40, 100, 0, Math.PI * 2)
      ctx.fill()

      // Main white rounded card
      ctx.save()
      ctx.shadowColor = "rgba(63, 143, 90, 0.10)"
      ctx.shadowBlur = 24
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = 8
      drawRoundRect(ctx, cardX, cardY, cardW, finalCardH, 32)
      ctx.fillStyle = "#ffffff"
      ctx.fill()
      ctx.restore()

      drawRoundRect(ctx, cardX, cardY, cardW, finalCardH, 32)
      ctx.strokeStyle = "#e6efe2"
      ctx.lineWidth = 2
      ctx.stroke()

      // 1. Top brand bar
      y = cardY + 36
      ctx.fillStyle = "#3f8f5a"
      ctx.beginPath()
      ctx.arc(contentX + 7, y + 14, 7, 0, Math.PI * 2)
      ctx.fill()

      ctx.font = "bold 24px sans-serif"
      ctx.fillStyle = "#3f8f5a"
      ctx.textAlign = "left"
      ctx.fillText("鲜存记 · 食材保鲜小抄", contentX + 24, y + 1)

      ctx.font = "22px sans-serif"
      ctx.fillStyle = "#7f8a7b"
      ctx.textAlign = "right"
      ctx.fillText(categoryName, contentX + contentW, y + 2)

      y += 34 + 22
      ctx.strokeStyle = "#eef3eb"
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(contentX, y)
      ctx.lineTo(contentX + contentW, y)
      ctx.stroke()

      // 2. Title + status pill row
      y += 28
      ctx.textAlign = "left"
      var pillLabel = fridgeStatus.label || "查看保存建议"
      ctx.font = "bold 23px sans-serif"
      var pillW = Math.ceil(ctx.measureText(pillLabel).width) + 40
      var pillH = 48
      var pillX = contentX + contentW - pillW
      var pillY = y + 6

      drawRoundRect(ctx, pillX, pillY, pillW, pillH, 24)
      ctx.fillStyle = colors.pillBg
      ctx.fill()

      ctx.fillStyle = colors.pillText
      ctx.textAlign = "center"
      ctx.fillText(pillLabel, pillX + pillW / 2, pillY + 12)

      ctx.textAlign = "left"
      var titleMaxW = contentW - pillW - 20
      var titleSize = chooseTitleFontSize(ctx, food.name, titleMaxW)
      ctx.font = "bold " + titleSize + "px sans-serif"
      ctx.fillStyle = "#243126"
      var titleLines = wrapText(ctx, food.name, titleMaxW, 1)
      var titleY = y + Math.round((60 - titleSize) / 2)
      ctx.fillText(titleLines[0] || food.name, contentX, titleY)

      // 3. Highlighted fridge advice box
      y += 66 + 26
      drawRoundRect(ctx, contentX, y, contentW, adviceBoxH, 20)
      ctx.fillStyle = colors.boxBg
      ctx.fill()

      drawLeftRoundedBar(ctx, contentX, y, 10, adviceBoxH, 10)
      ctx.fillStyle = colors.bar
      ctx.fill()

      ctx.font = "bold 22px sans-serif"
      ctx.fillStyle = colors.label
      ctx.fillText("能不能放冰箱", contentX + 32, y + 24)

      ctx.font = adviceFont
      ctx.fillStyle = "#243126"
      drawLines(ctx, adviceLines, contentX + 32, y + 24 + 28 + 12, adviceLineH)

      // 4. Shelf-life 2-column cards
      y += adviceBoxH + 24
      var leftCardX = contentX
      var rightCardX = contentX + shelfColW + shelfGap

      drawRoundRect(ctx, leftCardX, y, shelfColW, shelfBoxH, 20)
      ctx.fillStyle = "#f7fbf4"
      ctx.fill()

      drawRoundRect(ctx, rightCardX, y, shelfColW, shelfBoxH, 20)
      ctx.fillStyle = "#f7fbf4"
      ctx.fill()

      ctx.font = "22px sans-serif"
      ctx.fillStyle = "#7f8a7b"
      ctx.fillText("常温保存", leftCardX + 20, y + 22)
      ctx.fillText("冷藏保存", rightCardX + 20, y + 22)

      ctx.font = shelfFont
      ctx.fillStyle = "#243126"
      drawLines(ctx, roomLines, leftCardX + 20, y + 22 + 28 + 10, shelfLineH)
      drawLines(ctx, coldLines, rightCardX + 20, y + 22 + 28 + 10, shelfLineH)

      y += shelfBoxH

      // 5. Storage method box
      if (storageBoxH > 0) {
        y += 22
        drawRoundRect(ctx, contentX, y, contentW, storageBoxH, 20)
        ctx.fillStyle = "#f8fbf5"
        ctx.fill()

        ctx.font = "22px sans-serif"
        ctx.fillStyle = "#7f8a7b"
        ctx.fillText("怎么保存", contentX + 22, y + 22)

        ctx.font = storageFont
        ctx.fillStyle = "#334235"
        drawLines(ctx, storageLines, contentX + 22, y + 22 + 28 + 10, storageLineH)

        y += storageBoxH
      }

      // 6. Dashed separator anchored neatly above bottom QR section
      var qrSize = 156
      var qrSectionY = cardY + finalCardH - 42 - qrSize
      var dashY = qrSectionY - 36

      ctx.save()
      ctx.strokeStyle = "#d9e5d5"
      ctx.lineWidth = 2
      ctx.setLineDash([8, 8])
      ctx.beginPath()
      ctx.moveTo(contentX, dashY)
      ctx.lineTo(contentX + contentW, dashY)
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()

      // 7. Bottom QR引流区
      var qrX = contentX + contentW - qrSize
      var qrY = qrSectionY

      if (qrImg) {
        ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize)
      } else {
        drawRoundRect(ctx, qrX, qrY, qrSize, qrSize, 78)
        ctx.fillStyle = "#f1f6ee"
        ctx.fill()
        ctx.font = "20px sans-serif"
        ctx.fillStyle = "#7f8a7b"
        ctx.textAlign = "center"
        ctx.fillText("小程序码", qrX + qrSize / 2, qrY + qrSize / 2 - 10)
      }

      ctx.textAlign = "left"
      ctx.font = "bold 28px sans-serif"
      ctx.fillStyle = "#243126"
      ctx.fillText("长按识别小程序码", contentX, qrY + 26)

      ctx.font = "24px sans-serif"
      ctx.fillStyle = "#3f8f5a"
      ctx.fillText("查 260+ 种食物能不能放冰箱", contentX, qrY + 72)

      ctx.font = "21px sans-serif"
      ctx.fillStyle = "#8a9586"
      ctx.fillText("鲜存记 · 家庭冰箱保存指南", contentX, qrY + 114)

      return new Promise(function (resolve, reject) {
        wx.canvasToTempFilePath({
          canvas: canvas,
          destWidth: canvas.width,
          destHeight: canvas.height,
          fileType: "png",
          quality: 1,
          success: function (res) {
            resolve(res.tempFilePath)
          },
          fail: function (err) {
            reject(err || new Error("canvasToTempFilePath failed"))
          }
        })
      })
    })
  })
}

module.exports = {
  generateFoodPoster: generateFoodPoster
}

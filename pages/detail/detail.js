var foodUtils = require("../../utils/food")
var adConfig = require("../../config/ad")
var posterUtils = require("../../utils/poster")

function hasDisplayValue(value) {
  if (Array.isArray(value)) {
    return value.length > 0
  }

  return String(value || "").trim() !== ""
}

function createInfoItem(label, value) {
  return {
    label: label,
    value: value,
    visible: hasDisplayValue(value)
  }
}

function createInfoSection(title, items, tips) {
  var visibleItems = []
  var visibleTips = tips || []
  var i

  for (i = 0; i < items.length; i += 1) {
    if (items[i].visible) {
      visibleItems.push(items[i])
    }
  }

  return {
    title: title,
    items: visibleItems,
    tips: visibleTips,
    hasContent: visibleItems.length > 0 || visibleTips.length > 0
  }
}

function createStorageGuideSection(food) {
  var shelfLifeItems = []
  var roomTempItem = createInfoItem("常温", food.roomTempShelfLife)
  var coldItem = createInfoItem("冷藏", food.coldShelfLife)
  var items = [
    createInfoItem("怎么保存", food.storageMethod),
    createInfoItem("密封", food.sealedAdvice),
    createInfoItem("怕水", food.waterAdvice)
  ]
  var visibleItems = []
  var i

  if (roomTempItem.visible) {
    shelfLifeItems.push(roomTempItem)
  }

  if (coldItem.visible) {
    shelfLifeItems.push(coldItem)
  }

  for (i = 0; i < items.length; i += 1) {
    if (items[i].visible) {
      visibleItems.push(items[i])
    }
  }

  return {
    title: "保存指南",
    shelfLifeItems: shelfLifeItems,
    items: visibleItems,
    tips: [],
    hasContent: shelfLifeItems.length > 0 || visibleItems.length > 0
  }
}

function getVisibleTips(tips) {
  var visibleTips = []
  var sourceTips = tips || []
  var i

  for (i = 0; i < sourceTips.length; i += 1) {
    if (hasDisplayValue(sourceTips[i])) {
      visibleTips.push(sourceTips[i])
    }
  }

  return visibleTips
}

function buildInfoSections(food, visibleTips) {
  return [
    createStorageGuideSection(food),
    createInfoSection("注意事项", [
      createInfoItem("乙烯", food.ethyleneAdvice),
      createInfoItem("买回后", food.afterPurchaseAdvice)
    ], visibleTips)
  ]
}

function buildRelatedFoodCards(food) {
  var related = foodUtils.getRelatedFoods(food, 6)
  var list = []
  var i
  var item
  var status

  for (i = 0; i < related.length; i += 1) {
    item = related[i]
    status = foodUtils.getFridgeStatus(item)

    list.push({
      id: item.id,
      name: item.name,
      summary: item.summary,
      statusLabel: status.label,
      statusType: status.type
    })
  }

  return list
}

function safeDecode(value) {
  var text = String(value || "").trim()

  if (!text) {
    return ""
  }

  try {
    return decodeURIComponent(text).trim()
  } catch (error) {
    return text
  }
}

Page({
  data: {
    food: null,
    categoryName: "",
    fridgeStatus: null,
    fridgeAdvice: "",
    infoSections: [],
    relatedFoods: [],
    showAd: false,
    adUnitId: "",
    isGeneratingPoster: false
  },

  onLoad: function (options) {
    var foodId = safeDecode(options && options.id)
    var food = foodUtils.getFoodById(foodId)
    var category
    var fridgeStatus
    var fridgeAdvice
    var visibleTips
    var infoSections
    var adUnitId = adConfig.detailBannerId || ""

    if (!food) {
      this.setData({
        food: null,
        categoryName: "",
        fridgeStatus: null,
        fridgeAdvice: "",
        infoSections: [],
        relatedFoods: [],
        showAd: false,
        adUnitId: ""
      })

      wx.setNavigationBarTitle({
        title: "未找到食材 - 鲜存记"
      })
      return
    }

    category = foodUtils.getCategoryById(food.category)
    fridgeStatus = foodUtils.getFridgeStatus(food)
    fridgeAdvice = String(food.fridgeAdvice || food.summary || "").trim()
    visibleTips = getVisibleTips(food.tips)
    infoSections = buildInfoSections(food, visibleTips)

    wx.setNavigationBarTitle({
      title: food.name + "能放冰箱吗_怎么保存"
    })

    this.setData({
      food: food,
      categoryName: category ? category.name : "未分类",
      fridgeStatus: fridgeStatus,
      fridgeAdvice: fridgeAdvice,
      infoSections: infoSections,
      relatedFoods: buildRelatedFoodCards(food),
      showAd: Boolean(adConfig.enabled && adUnitId),
      adUnitId: adUnitId
    })
  },

  onAdError: function () {
    this.setData({
      showAd: false
    })
  },

  generatePoster: function () {
    var that = this
    var food = this.data.food

    if (!food || this.data.isGeneratingPoster) {
      return
    }

    this.setData({
      isGeneratingPoster: true
    })

    wx.showLoading({
      title: "正在生成海报...",
      mask: true
    })

    posterUtils.generateFoodPoster(this, {
      food: food,
      categoryName: this.data.categoryName,
      fridgeStatus: this.data.fridgeStatus,
      fridgeAdvice: this.data.fridgeAdvice,
      qrCodePath: "/assets/qrcode.png"
    }).then(function (tempFilePath) {
      wx.hideLoading()
      that.setData({
        isGeneratingPoster: false
      })

      if (typeof wx.showShareImageMenu === "function") {
        wx.showShareImageMenu({
          path: tempFilePath,
          fail: function (err) {
            var msg = String((err && err.errMsg) || "")

            if (msg.indexOf("cancel") !== -1) {
              return
            }

            wx.previewImage({
              urls: [tempFilePath],
              current: tempFilePath
            })
          }
        })
        return
      }

      wx.previewImage({
        urls: [tempFilePath],
        current: tempFilePath
      })
    }).catch(function () {
      wx.hideLoading()
      that.setData({
        isGeneratingPoster: false
      })

      wx.showToast({
        title: "海报生成失败，请重试",
        icon: "none"
      })
    })
  },

  goToTag: function (event) {
    var tag = event.currentTarget.dataset.tag

    if (!tag) {
      return
    }

    wx.navigateTo({
      url: "/pages/search/search?tag=" + encodeURIComponent(tag)
    })
  },

  goToRelatedFood: function (event) {
    var id = event.currentTarget.dataset.id
    var url

    if (!id) {
      return
    }

    url = "/pages/detail/detail?id=" + encodeURIComponent(id)

    if (getCurrentPages().length >= 9) {
      wx.redirectTo({
        url: url
      })
      return
    }

    wx.navigateTo({
      url: url
    })
  },

  onShareAppMessage: function () {
    var food = this.data.food

    if (!food) {
      return {
        title: "鲜存记 - 冰箱食物保存查询",
        path: "/pages/home/home"
      }
    }

    return {
      title: food.name + "能放冰箱吗？" + food.summary,
      path: "/pages/detail/detail?id=" + encodeURIComponent(food.id)
    }
  },

  onShareTimeline: function () {
    var food = this.data.food

    if (!food) {
      return {
        title: "鲜存记 - 冰箱食物保存查询"
      }
    }

    return {
      title: food.name + "能放冰箱吗？" + food.summary,
      query: "id=" + encodeURIComponent(food.id)
    }
  }
})

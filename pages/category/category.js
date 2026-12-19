var categoryData = require("../../data/categories")
var foodUtils = require("../../utils/food")
var categories = categoryData.categories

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

function isValidCategoryId(categoryId) {
  for (var i = 0; i < categories.length; i += 1) {
    if (categories[i].id === categoryId) {
      return true
    }
  }

  return false
}

function buildCategories(activeCategoryId) {
  var list = []

  for (var i = 0; i < categories.length; i += 1) {
    var category = categories[i]
    list.push({
      id: category.id,
      name: category.name,
      shortName: category.shortName || category.name,
      desc: category.desc,
      isActive: category.id === activeCategoryId
    })
  }

  return list
}

function buildShelfLifeBrief(food) {
  var parts = []
  var roomTemp = String(food && food.roomTempShelfLife || "").trim()
  var cold = String(food && food.coldShelfLife || "").trim()

  if (roomTemp) {
    parts.push("常温 " + roomTemp)
  }

  if (cold) {
    parts.push("冷藏 " + cold)
  }

  return parts.join(" · ")
}

function buildFoodCards(categoryId) {
  var foods = foodUtils.getFoodsByCategory(categoryId)
  var list = []

  for (var i = 0; i < foods.length; i += 1) {
    var food = foods[i]
    var status = foodUtils.getFridgeStatus(food)

    list.push({
      id: food.id,
      name: food.name,
      statusLabel: status.label,
      statusType: status.type,
      shelfLifeBrief: buildShelfLifeBrief(food)
    })
  }

  return list
}

Page({
  data: {
    categories: buildCategories(""),
    activeCategoryId: "",
    activeCategory: null,
    foods: [],
    hasFoods: false,
    leftScrollTarget: "",
    rightScrollTop: 0
  },

  onLoad: function (options) {
    var firstCategory = categories[0]
    var activeCategoryId = safeDecode(options && options.categoryId)

    if (!firstCategory) {
      return
    }

    if (activeCategoryId && isValidCategoryId(activeCategoryId)) {
      this.setActiveCategory(activeCategoryId, { scrollLeft: true })
      return
    }

    this.setActiveCategory(firstCategory.id, { scrollLeft: false })
  },

  onShow: function () {
    var app = getApp()
    var pendingCategoryId = app && app.globalData ? app.globalData.pendingCategoryId : ""

    if (!pendingCategoryId) {
      return
    }

    app.globalData.pendingCategoryId = ""

    if (isValidCategoryId(pendingCategoryId)) {
      this.setActiveCategory(pendingCategoryId, { scrollLeft: true })
    }
  },

  setActiveCategory: function (categoryId, options) {
    var activeCategory = null
    var nextScrollTop = this.data.rightScrollTop === 0 ? 0.01 : 0
    var payload

    for (var i = 0; i < categories.length; i += 1) {
      if (categories[i].id === categoryId) {
        activeCategory = categories[i]
        break
      }
    }

    var foods = buildFoodCards(categoryId)

    if (activeCategory) {
      wx.setNavigationBarTitle({
        title: activeCategory.name + "保鲜保存方法"
      })
    }

    payload = {
      categories: buildCategories(categoryId),
      activeCategoryId: categoryId,
      activeCategory: activeCategory,
      foods: foods,
      hasFoods: foods.length > 0,
      rightScrollTop: nextScrollTop
    }

    if (options && options.scrollLeft) {
      payload.leftScrollTarget = "cat-" + categoryId
    }

    this.setData(payload)
  },

  onCategoryTap: function (event) {
    var id = event.currentTarget.dataset.id

    if (!id || id === this.data.activeCategoryId) {
      return
    }

    this.setActiveCategory(id, { scrollLeft: false })
  },

  goToSearch: function () {
    wx.navigateTo({
      url: "/pages/search/search?focus=1"
    })
  },

  goToDetail: function (event) {
    var id = event.currentTarget.dataset.id

    if (!id) {
      return
    }

    wx.navigateTo({
      url: "/pages/detail/detail?id=" + encodeURIComponent(id)
    })
  },

  onShareAppMessage: function () {
    var activeCategory = this.data.activeCategory

    if (!activeCategory) {
      return {
        title: "食物保鲜分类查询 - 鲜存记",
        path: "/pages/category/category"
      }
    }

    return {
      title: activeCategory.name + "保鲜保存方法 - 鲜存记",
      path: "/pages/category/category?categoryId=" + encodeURIComponent(activeCategory.id)
    }
  },

  onShareTimeline: function () {
    var activeCategory = this.data.activeCategory

    if (!activeCategory) {
      return {
        title: "食物保鲜分类查询 - 鲜存记"
      }
    }

    return {
      title: activeCategory.name + "保鲜保存方法 - 鲜存记",
      query: "categoryId=" + encodeURIComponent(activeCategory.id)
    }
  }
})

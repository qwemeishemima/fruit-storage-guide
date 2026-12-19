var foodUtils = require("../../utils/food")
var adConfig = require("../../config/ad")

var tagTitleMap = {
  "不能放冰箱": "不能放冰箱的食物清单",
  "怕水": "保存前不能洗的食材清单",
  "必须冷藏": "必须冷藏的食物清单",
  "建议冷冻": "建议放冰箱冷冻的食物清单",
  "开封后需冷藏": "开封后必须放冰箱冷藏的食物清单",
  "叶菜": "绿叶菜保存方法大全",
  "容易坏": "容易坏的食材保存指南"
}

function getTagPageTitle(tag) {
  return tagTitleMap[tag] || (tag + "食物保存清单")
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

function buildResultCards(foods) {
  var list = []

  for (var i = 0; i < foods.length; i += 1) {
    var food = foods[i]
    var category = foodUtils.getCategoryById(food.category)

    list.push({
      id: food.id,
      name: food.name,
      summary: food.summary,
      categoryName: category ? category.name : "未分类",
      visibleTags: (food.tags || []).slice(0, 3)
    })
  }

  return list
}

Page({
  data: {
    keyword: "",
    hotKeywords: ["香蕉", "蚝油", "隔夜菜", "鸡蛋", "蜂蜜", "西瓜", "土豆", "大闸蟹", "牛奶", "木耳", "吐司面包", "代煎中药"],
    results: [],
    hasSearched: false,
    mode: "search",
    activeTag: "",
    tagTitle: "",
    autoFocus: false,
    showAd: false,
    adUnitId: ""
  },

  onLoad: function (options) {
    var that = this
    var adUnitId = adConfig.searchBannerId || ""
    var tag = safeDecode(options && options.tag)
    var keyword = safeDecode(options && options.keyword)
    var tagTitle

    this.setData({
      showAd: Boolean(adConfig.enabled && adUnitId),
      adUnitId: adUnitId
    })

    if (options && options.focus === "1") {
      setTimeout(function () {
        that.setData({
          autoFocus: true
        })
      }, 120)
    }

    if (tag) {
      tagTitle = getTagPageTitle(tag)
      wx.setNavigationBarTitle({
        title: tagTitle
      })

      this.setData({
        keyword: "",
        results: buildResultCards(foodUtils.getFoodsByTag(tag)),
        hasSearched: true,
        mode: "tag",
        activeTag: tag,
        tagTitle: tagTitle
      })
      return
    }

    if (keyword) {
      this.runKeywordSearch(keyword)
      return
    }

    wx.setNavigationBarTitle({
      title: "搜索食物保存方法"
    })
  },

  runKeywordSearch: function (rawKeyword) {
    var keyword = String(rawKeyword || "").trim()

    if (!keyword) {
      wx.setNavigationBarTitle({
        title: "搜索食物保存方法"
      })

      this.setData({
        keyword: "",
        results: [],
        hasSearched: false,
        mode: "search",
        activeTag: "",
        tagTitle: ""
      })
      return
    }

    wx.setNavigationBarTitle({
      title: keyword + "怎么保存_搜索结果"
    })

    this.setData({
      keyword: keyword,
      results: buildResultCards(foodUtils.searchFoods(keyword)),
      hasSearched: true,
      mode: "search",
      activeTag: "",
      tagTitle: ""
    })
  },

  onKeywordInput: function (event) {
    var value = event.detail.value

    if (!String(value || "").trim() && this.data.mode === "search") {
      wx.setNavigationBarTitle({
        title: "搜索食物保存方法"
      })

      this.setData({
        keyword: value,
        results: [],
        hasSearched: false,
        activeTag: "",
        tagTitle: ""
      })
      return
    }

    this.setData({
      keyword: value
    })
  },

  onHotKeywordTap: function (event) {
    var keyword = event.currentTarget.dataset.keyword

    if (!keyword) {
      return
    }

    this.runKeywordSearch(keyword)
  },

  onSearch: function () {
    this.runKeywordSearch(this.data.keyword)
  },

  onAdError: function () {
    this.setData({
      showAd: false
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
    var keyword = this.data.keyword.trim()
    var activeTag = this.data.activeTag

    if (this.data.mode === "tag" && activeTag) {
      return {
        title: (this.data.tagTitle || getTagPageTitle(activeTag)) + " - 鲜存记",
        path: "/pages/search/search?tag=" + encodeURIComponent(activeTag)
      }
    }

    if (this.data.hasSearched && keyword) {
      return {
        title: keyword + "怎么保存？来鲜存记查一查",
        path: "/pages/search/search?keyword=" + encodeURIComponent(keyword)
      }
    }

    return {
      title: "搜索食物保存方法 - 鲜存记",
      path: "/pages/search/search"
    }
  },

  onShareTimeline: function () {
    var keyword = this.data.keyword.trim()
    var activeTag = this.data.activeTag

    if (this.data.mode === "tag" && activeTag) {
      return {
        title: (this.data.tagTitle || getTagPageTitle(activeTag)) + " - 鲜存记",
        query: "tag=" + encodeURIComponent(activeTag)
      }
    }

    if (this.data.hasSearched && keyword) {
      return {
        title: keyword + "怎么保存？来鲜存记查一查",
        query: "keyword=" + encodeURIComponent(keyword)
      }
    }

    return {
      title: "搜索食物保存方法 - 鲜存记"
    }
  }
})

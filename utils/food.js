var foodsData = require("../data/foods")
var categoriesData = require("../data/categories")

var foods = foodsData.foods
var categories = categoriesData.categories

function normalizeKeyword(keyword) {
  return String(keyword || "").trim().toLowerCase()
}

function includesKeyword(value, keyword) {
  return String(value || "").toLowerCase().indexOf(keyword) !== -1
}

function getAllFoods() {
  return foods
}

function getFoodById(id) {
  var targetId = normalizeKeyword(id)
  var i

  for (i = 0; i < foods.length; i += 1) {
    if (normalizeKeyword(foods[i].id) === targetId) {
      return foods[i]
    }
  }

  return null
}

function getFoodsByCategory(categoryId) {
  var targetCategory = normalizeKeyword(categoryId)
  var result = []
  var i

  if (!targetCategory) {
    return result
  }

  for (i = 0; i < foods.length; i += 1) {
    if (normalizeKeyword(foods[i].category) === targetCategory) {
      result.push(foods[i])
    }
  }

  return result
}

function foodMatchesKeyword(food, targetKeyword) {
  var searchableItems = []
  var aliases = food.aliases || []
  var keywords = food.keywords || []
  var tags = food.tags || []
  var i

  searchableItems.push(food.name)

  for (i = 0; i < aliases.length; i += 1) {
    searchableItems.push(aliases[i])
  }

  for (i = 0; i < keywords.length; i += 1) {
    searchableItems.push(keywords[i])
  }

  for (i = 0; i < tags.length; i += 1) {
    searchableItems.push(tags[i])
  }

  for (i = 0; i < searchableItems.length; i += 1) {
    if (includesKeyword(searchableItems[i], targetKeyword)) {
      return true
    }
  }

  return false
}

function searchFoods(keyword) {
  var targetKeyword = normalizeKeyword(keyword)
  var result = []
  var i

  if (!targetKeyword) {
    return result
  }

  for (i = 0; i < foods.length; i += 1) {
    if (foodMatchesKeyword(foods[i], targetKeyword)) {
      result.push(foods[i])
    }
  }

  return result
}

function getFoodsByTag(tag) {
  var targetTag = normalizeKeyword(tag)
  var result = []
  var i
  var j
  var tags

  if (!targetTag) {
    return result
  }

  for (i = 0; i < foods.length; i += 1) {
    tags = foods[i].tags || []

    for (j = 0; j < tags.length; j += 1) {
      if (normalizeKeyword(tags[j]) === targetTag) {
        result.push(foods[i])
        break
      }
    }
  }

  return result
}

function getCategoryById(categoryId) {
  var targetCategory = normalizeKeyword(categoryId)
  var i

  for (i = 0; i < categories.length; i += 1) {
    if (normalizeKeyword(categories[i].id) === targetCategory) {
      return categories[i]
    }
  }

  return null
}

function hasTag(food, tag) {
  var tags = (food && food.tags) || []
  var targetTag = normalizeKeyword(tag)
  var i

  for (i = 0; i < tags.length; i += 1) {
    if (normalizeKeyword(tags[i]) === targetTag) {
      return true
    }
  }

  return false
}

function getFridgeStatus(food) {
  var bestStorage = food && food.shelfLife ? food.shelfLife.bestStorage : ""

  if (bestStorage === "cold") {
    if (hasTag(food, "开封后需冷藏")) {
      return {
        type: "cold",
        label: "开封后需冷藏"
      }
    }

    return {
      type: "cold",
      label: hasTag(food, "必须冷藏") ? "必须冷藏" : "建议冷藏"
    }
  }

  if (bestStorage === "avoidCold") {
    return {
      type: "avoidCold",
      label: "不建议放冰箱"
    }
  }

  if (bestStorage === "roomTemp" || bestStorage === "room") {
    return {
      type: "roomTemp",
      label: "常温保存为主"
    }
  }

  if (bestStorage === "flexible" || bestStorage === "both") {
    return {
      type: "flexible",
      label: "常温/冷藏均可"
    }
  }

  if (bestStorage === "freeze") {
    return {
      type: "freeze",
      label: "建议冷冻"
    }
  }

  return {
    type: "default",
    label: "查看保存建议"
  }
}

function hashString(text) {
  var str = String(text || "")
  var hash = 0
  var i

  for (i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % 1000003
  }

  return hash
}

function getRelatedFoods(food, limit) {
  var maxCount = typeof limit === "number" && limit > 0 ? limit : 6
  var specificTags = ["不能放冰箱", "容易坏", "怕水", "必须冷藏", "需要密封", "建议冷冻", "开封后需冷藏"]
  var currentTags
  var currentTagMap = {}
  var scored = []
  var i
  var j
  var candidate
  var candidateTags
  var score
  var groups = []
  var currentScore = null
  var currentGroup = null
  var result = []
  var offset
  var idx

  if (!food || !food.id) {
    return result
  }

  currentTags = food.tags || []
  for (i = 0; i < currentTags.length; i += 1) {
    currentTagMap[normalizeKeyword(currentTags[i])] = true
  }

  for (i = 0; i < foods.length; i += 1) {
    candidate = foods[i]

    if (candidate.id === food.id) {
      continue
    }

    score = 0
    if (food.category && candidate.category === food.category) {
      score += 10
    }

    candidateTags = candidate.tags || []
    for (j = 0; j < candidateTags.length; j += 1) {
      if (currentTagMap[normalizeKeyword(candidateTags[j])]) {
        score += specificTags.indexOf(candidateTags[j]) !== -1 ? 3 : 2
      }
    }

    if (score > 0) {
      scored.push({
        food: candidate,
        score: score
      })
    }
  }

  scored.sort(function (a, b) {
    if (b.score !== a.score) {
      return b.score - a.score
    }

    return String(a.food.id || "").localeCompare(String(b.food.id || ""))
  })

  for (i = 0; i < scored.length; i += 1) {
    if (scored[i].score !== currentScore) {
      currentScore = scored[i].score
      currentGroup = []
      groups.push(currentGroup)
    }
    currentGroup.push(scored[i].food)
  }

  for (i = 0; i < groups.length && result.length < maxCount; i += 1) {
    currentGroup = groups[i]
    offset = hashString(food.id) % currentGroup.length

    for (j = 0; j < currentGroup.length && result.length < maxCount; j += 1) {
      idx = (offset + j) % currentGroup.length
      result.push(currentGroup[idx])
    }
  }

  return result
}

module.exports = {
  getAllFoods: getAllFoods,
  getFoodById: getFoodById,
  getFoodsByCategory: getFoodsByCategory,
  searchFoods: searchFoods,
  getFoodsByTag: getFoodsByTag,
  getCategoryById: getCategoryById,
  getFridgeStatus: getFridgeStatus,
  getRelatedFoods: getRelatedFoods
}

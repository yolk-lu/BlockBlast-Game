#include "blocks.h"
#include <algorithm>
#include <chrono>

namespace blockblast {

BlockLibrary::BlockLibrary()
	: templates_{
		{"Dot", {{0, 0}}},
		{"Line2", {{0, 0}, {1, 0}}},
		{"Line3", {{0, 0}, {1, 0}, {2, 0}}},
		{"Line4", {{0, 0}, {1, 0}, {2, 0}, {3, 0}}},
        {"Line5", {{0, 0}, {1, 0}, {2, 0}, {3, 0}, {4, 0}}},
		{"Square2", {{0, 0}, {1, 0}, {0, 1}, {1, 1}}},
		{"Square3", {{0, 0}, {1, 0}, {2, 0}, {0, 1}, {1, 1}, {2, 1}, {0, 2}, {1, 2}, {2, 2}}},
        {"L3", {{0, 0}, {0, 1}, {1, 1}}},
		{"L4", {{0, 0}, {0, 1}, {0, 2}, {1, 2}}},
		{"L5", {{0, 0}, {0, 1}, {0, 2}, {1, 2}, {2, 2}}},
        {"T4", {{0, 0}, {1, 0}, {2, 0}, {1, 1}}},
		{"Z4", {{0, 0}, {1, 0}, {1, 1}, {2, 1}}},
	},
	rng_(static_cast<unsigned int>(
	    std::chrono::steady_clock::now().time_since_epoch().count())) {}

std::array<BlockTemplate, 3> BlockLibrary::randomChoices() {
	std::array<BlockTemplate, 3> result{};
	std::uniform_int_distribution<std::size_t> dist(0, templates_.size() - 1);

	for (std::size_t i = 0; i < result.size(); ++i) {
		result[i] = templates_[dist(rng_)];
		const int rotation = randomRotation();
		result[i].cells = rotateClockwise(result[i].cells, rotation);
		result[i].name += "_R" + std::to_string(rotation);
	}
	return result;
}

int BlockLibrary::randomRotation() {
	std::uniform_int_distribution<int> rotDist(0, 3);
	return rotDist(rng_);
}

BlockShape BlockLibrary::rotateClockwise(const BlockShape& shape, int times) {
	if (shape.empty()) {
		return {};
	}

	int normalizedTimes = times % 4;
	if (normalizedTimes < 0) {
		normalizedTimes += 4;
	}

	BlockShape result = shape;
	for (int step = 0; step < normalizedTimes; ++step) {
		BlockShape rotated;
		rotated.reserve(result.size());

		for (const Point& p : result) {
			rotated.push_back({p.y, -p.x});
		}

		int minX = rotated[0].x;
		int minY = rotated[0].y;
		for (const Point& p : rotated) {
			minX = std::min(minX, p.x);
			minY = std::min(minY, p.y);
		}

		for (Point& p : rotated) {
			p.x -= minX;
			p.y -= minY;
		}

		std::sort(rotated.begin(), rotated.end(), [](const Point& a, const Point& b) {
			if (a.y != b.y) {
				return a.y < b.y;
			}
			return a.x < b.x;
		});

		result = rotated;
	}

	return result;
}

}  // namespace blockblast

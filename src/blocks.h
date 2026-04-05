#pragma once

#include <array>
#include <random>
#include <string>
#include <vector>

namespace blockblast {

struct Point {
	int x;
	int y;
};

using BlockShape = std::vector<Point>;

struct BlockTemplate {
	std::string name;
	BlockShape cells;
};

class BlockLibrary {
public:
	BlockLibrary();

	std::array<BlockTemplate, 3> randomChoices();
	int randomRotation();
	static BlockShape rotateClockwise(const BlockShape& shape, int times = 1);

private:
	std::vector<BlockTemplate> templates_;
	std::mt19937 rng_;
};

}  // namespace blockblast
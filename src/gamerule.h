#pragma once

#include <array>
#include <ostream>
#include <vector>

#include "blocks.h"

namespace blockblast {

class GameRule {
public:
	static constexpr int kBoardSize = 8;
	using Board = std::vector<std::vector<int>>;

	GameRule();

	const Board& board() const;
	const std::array<BlockTemplate, 3>& choices() const;
	int score() const;

	bool placeChoice(int choiceIndex, int left, int top);
	bool isGameOver() const;
	void reset();
	void rerollChoices();

	void printBoard(std::ostream& os) const;
	void printChoices(std::ostream& os) const;

private:
	Board board_;
	BlockLibrary blockLibrary_;
	std::array<BlockTemplate, 3> choices_;
	int score_;
	int nextBlockId_;

	void refillChoices();
	bool allChoicesUsed() const;
	bool canPlace(const BlockShape& shape, int left, int top) const;
	void stampBlock(const BlockShape& shape, int left, int top, int blockId);
	int clearCompletedLines();
	bool hasAnyValidMove() const;
};

}  // namespace blockblast


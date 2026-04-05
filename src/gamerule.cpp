#include "gamerule.h"

#include <algorithm>
#include <iomanip>
#include <iostream>

namespace blockblast {

GameRule::GameRule()
    : board_(kBoardSize, std::vector<int>(kBoardSize, 0)), score_(0), nextBlockId_(1) {
    refillChoices();
}

const GameRule::Board& GameRule::board() const {
    return board_;
}

const std::array<BlockTemplate, 3>& GameRule::choices() const {
    return choices_;
}

int GameRule::score() const {
    return score_;
}

void GameRule::reset() {
    for (auto& row : board_) {
        std::fill(row.begin(), row.end(), 0);
    }
    score_ = 0;
    nextBlockId_ = 1;
    rerollChoices();
}

void GameRule::rerollChoices() {
    choices_ = blockLibrary_.randomChoices();
}

void GameRule::refillChoices() {
    if (allChoicesUsed()) {
        rerollChoices();
    }
}

bool GameRule::allChoicesUsed() const {
    for (const auto& choice : choices_) {
        if (!choice.cells.empty()) {
            return false;
        }
    }
    return true;
}

bool GameRule::canPlace(const BlockShape& shape, int left, int top) const {
    for (const Point& p : shape) {
        const int x = left + p.x;
        const int y = top + p.y;

        if (x < 0 || x >= kBoardSize || y < 0 || y >= kBoardSize) {
            return false;
        }
        if (board_[y][x] != 0) {
            return false;
        }
    }
    return true;
}

void GameRule::stampBlock(const BlockShape& shape, int left, int top, int blockId) {
    for (const Point& p : shape) {
        board_[top + p.y][left + p.x] = blockId;
    }
}

int GameRule::clearCompletedLines() {
    std::array<bool, kBoardSize> fullRows{};
    std::array<bool, kBoardSize> fullCols{};
    int clearedCount = 0;

    for (int y = 0; y < kBoardSize; ++y) {
        bool allFilled = true;
        for (int x = 0; x < kBoardSize; ++x) {
            if (board_[y][x] == 0) {
                allFilled = false;
                break;
            }
        }
        fullRows[y] = allFilled;
        if (allFilled) {
            ++clearedCount;
        }
    }

    for (int x = 0; x < kBoardSize; ++x) {
        bool allFilled = true;
        for (int y = 0; y < kBoardSize; ++y) {
            if (board_[y][x] == 0) {
                allFilled = false;
                break;
            }
        }
        fullCols[x] = allFilled;
        if (allFilled) {
            ++clearedCount;
        }
    }

    if (clearedCount == 0) {
        return 0;
    }

    for (int y = 0; y < kBoardSize; ++y) {
        for (int x = 0; x < kBoardSize; ++x) {
            if (fullRows[y] || fullCols[x]) {
                board_[y][x] = 0;
            }
        }
    }
    return clearedCount;
}

bool GameRule::placeChoice(int choiceIndex, int left, int top) {
    if (choiceIndex < 0 || choiceIndex >= static_cast<int>(choices_.size())) {
        return false;
    }
    if (choices_[choiceIndex].cells.empty()) {
        return false;
    }

    const BlockShape& shape = choices_[choiceIndex].cells;
    if (!canPlace(shape, left, top)) {
        return false;
    }

    stampBlock(shape, left, top, nextBlockId_++);
    score_ += static_cast<int>(shape.size());
    score_ += clearCompletedLines() * 10;

    choices_[choiceIndex].name.clear();
    choices_[choiceIndex].cells.clear();

    refillChoices();
    return true;
}

bool GameRule::hasAnyValidMove() const {
    for (const BlockTemplate& option : choices_) {
        if (option.cells.empty()) {
            continue;
        }

        for (int y = 0; y < kBoardSize; ++y) {
            for (int x = 0; x < kBoardSize; ++x) {
                if (canPlace(option.cells, x, y)) {
                    return true;
                }
            }
        }
    }
    return false;
}

bool GameRule::isGameOver() const {
    return !hasAnyValidMove();
}

void GameRule::printBoard(std::ostream& os) const {
    os << "\n   ";
    for (int x = 0; x < kBoardSize; ++x) {
        os << x << ' ';
    }
    os << "\n";

    for (int y = 0; y < kBoardSize; ++y) {
        os << std::setw(2) << y << ' ';
        for (int x = 0; x < kBoardSize; ++x) {
            os << (board_[y][x] ? "# " : ". ");
        }
        os << "\n";
    }
}

void GameRule::printChoices(std::ostream& os) const {
    os << "\n本回合可用方塊:\n";
    for (std::size_t i = 0; i < choices_.size(); ++i) {
        os << (i + 1) << ". " << choices_[i].name << "  cells=";
        for (const Point& p : choices_[i].cells) {
            os << '(' << p.x << ',' << p.y << ") ";
        }
        os << "\n";
    }
}

}  // namespace blockblast

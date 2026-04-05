#pragma once

#include <string>

#include "gamerule.h"

namespace blockblast {

class GameApi {
public:
    GameApi();

    const GameRule& game() const;

    bool place(int choiceIndex1Based, int x, int y, std::string* errorMessage = nullptr);
    void newTurn();

    std::string stateJson() const;
    std::string placeJson(int choiceIndex1Based, int x, int y);
    std::string newTurnJson();

private:
    GameRule game_;

    static std::string escapeJson(const std::string& s);
};

}  // namespace blockblast
